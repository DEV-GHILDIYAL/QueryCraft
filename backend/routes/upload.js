const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const csv = require('csv-parser');
const xlsx = require('xlsx');
const dbManager = require('../lib/dbManager');

const router = express.Router();

// Configure Multer for 10MB limit
const upload = multer({
  dest: 'uploads/',
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});

function sanitizeColumnName(name) {
  if (!name) return 'unnamed_column';
  return name.toString().trim().toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/^_+|_+$/g, '');
}

function detectType(value) {
  if (value === null || value === undefined || value === '') return 'TEXT';
  if (!isNaN(value) && !isNaN(parseFloat(value))) return 'DOUBLE PRECISION';
  return 'TEXT';
}

router.post('/', upload.single('file'), async (req, res) => {
  const { file } = req;
  const tenantId = req.headers['x-tenant-id'] || 'default';

  if (!file) return res.status(400).json({ error: 'No file uploaded' });

  const baseTableName = sanitizeColumnName(path.parse(file.originalname).name);
  const results = [];
  const columns = new Set();
  const columnTypes = {};

  try {
    // 1. Parse File for Type Detection (Limited to 1000 rows for performance)
    if (file.originalname.endsWith('.csv')) {
      await new Promise((resolve, reject) => {
        fs.createReadStream(file.path)
          .pipe(csv())
          .on('data', (data) => {
            if (Object.values(data).every(val => !val)) return;
            if (results.length < 1000) {
              results.push(data);
              Object.entries(data).forEach(([key, value]) => {
                const sanKey = sanitizeColumnName(key);
                columns.add(sanKey);
                if (!columnTypes[sanKey] || columnTypes[sanKey] === 'TEXT') {
                  columnTypes[sanKey] = detectType(value);
                }
              });
            }
          })
          .on('end', resolve)
          .on('error', reject);
      });
    } else if (file.originalname.endsWith('.xlsx')) {
      const workbook = xlsx.readFile(file.path);
      const data = xlsx.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]]);
      data.forEach(row => {
        if (results.length < 1000) {
          results.push(row);
          Object.entries(row).forEach(([key, value]) => {
            const sanKey = sanitizeColumnName(key);
            columns.add(sanKey);
            if (!columnTypes[sanKey] || columnTypes[sanKey] === 'TEXT') {
              columnTypes[sanKey] = detectType(value);
            }
          });
        }
      });
    }

    // 2. Create Table with tenant_id and RLS
    const colDef = Array.from(columns).map(c => `"${c}" ${columnTypes[c]}`).join(', ');
    
    await dbManager.withTenant(tenantId, async (client) => {
      // DROP existing (optional safety)
      await client.query(`DROP TABLE IF EXISTS "${baseTableName}"`);
      
      // CREATE table with tenant_id
      await client.query(`CREATE TABLE "${baseTableName}" (
        tenant_id UUID NOT NULL DEFAULT current_setting('app.current_tenant_id')::uuid,
        ${colDef}
      )`);

      // ENABLE RLS
      await client.query(`ALTER TABLE "${baseTableName}" ENABLE ROW LEVEL SECURITY`);
      await client.query(`CREATE POLICY tenant_isolation_${baseTableName} ON "${baseTableName}" USING (tenant_id = current_setting('app.current_tenant_id')::uuid)`);

      // INSERT Data (Batched or sequential for now)
      const cols = Array.from(columns);
      const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');
      const sql = `INSERT INTO "${baseTableName}" (${cols.map(c => `"${c}"`).join(', ')}) VALUES (${placeholders})`;

      for (const row of results) {
        const values = cols.map(col => {
          const originalKey = Object.keys(row).find(k => sanitizeColumnName(k) === col);
          return row[originalKey] || null;
        });
        await client.query(sql, values);
      }

      // 3. Register Dataset Metadata
      await client.query(
        'INSERT INTO datasets (tenant_id, name, status, row_count) VALUES ($1, $2, $3, $4)',
        [tenantId, baseTableName, 'ready', results.length]
      );
    });

    if (fs.existsSync(file.path)) fs.unlinkSync(file.path);

    res.json({
      message: 'File uploaded and table created successfully with RLS',
      tableName: baseTableName,
      columns: Array.from(columns),
      rowCount: results.length
    });

  } catch (error) {
    console.error('Upload Error:', error);
    if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
    res.status(500).json({ error: 'Failed to process file', details: error.message });
  }
});

module.exports = router;
