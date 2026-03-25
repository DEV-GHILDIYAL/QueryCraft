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

/**
 * Sanitize column names: remove special chars, replace spaces with underscores, lowercase.
 */
function sanitizeColumnName(name) {
  if (!name) return 'unnamed_column';
  return name.toString()
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .replace(/^_+|_+$/g, '');
}

/**
 * Detect type of a value. Fallback to TEXT.
 */
function detectType(value) {
  if (value === null || value === undefined || value === '') return 'TEXT';
  if (!isNaN(value) && !isNaN(parseFloat(value))) return 'REAL';
  if (!isNaN(Date.parse(value))) return 'TEXT'; // SQLite stores dates as TEXT
  return 'TEXT';
}

router.post('/', upload.single('file'), async (req, res) => {
  const { file } = req;
  const userId = req.headers['x-user-id'] || 'default'; // Temporary user identification

  if (!file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const tableName = sanitizeColumnName(path.parse(file.originalname).name);
  const results = [];
  const columns = new Set();
  const columnTypes = {};

  try {
    if (file.originalname.endsWith('.csv')) {
      await new Promise((resolve, reject) => {
        fs.createReadStream(file.path)
          .pipe(csv())
          .on('data', (data) => {
            // Skip empty rows
            if (Object.values(data).every(val => !val)) return;
            
            if (results.length < 1000) { // Limit initial parse for type detection
              results.push(data);
              Object.entries(data).forEach(([key, value]) => {
                const sanitizedKey = sanitizeColumnName(key);
                columns.add(sanitizedKey);
                if (!columnTypes[sanitizedKey] || columnTypes[sanitizedKey] === 'TEXT') {
                  columnTypes[sanitizedKey] = detectType(value);
                }
              });
            }
          })
          .on('end', resolve)
          .on('error', reject);
      });
    } else if (file.originalname.endsWith('.xlsx') || file.originalname.endsWith('.xls')) {
      const workbook = xlsx.readFile(file.path);
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const data = xlsx.utils.sheet_to_json(sheet);
      
      data.forEach(row => {
        if (Object.values(row).every(val => !val)) return;
        results.push(row);
        Object.entries(row).forEach(([key, value]) => {
          const sanitizedKey = sanitizeColumnName(key);
          columns.add(sanitizedKey);
          if (!columnTypes[sanitizedKey] || columnTypes[sanitizedKey] === 'TEXT') {
            columnTypes[sanitizedKey] = detectType(value);
          }
        });
      });
    }

    // Create Table
    const colDef = Array.from(columns).map(col => `"${col}" ${columnTypes[col] || 'TEXT'}`).join(', ');
    await dbManager.run(userId, `DROP TABLE IF EXISTS "${tableName}"`);
    await dbManager.run(userId, `CREATE TABLE "${tableName}" (${colDef})`);

    // Insert Data
    const insertData = async () => {
      const placeholders = Array.from(columns).map(() => '?').join(', ');
      const sql = `INSERT INTO "${tableName}" (${Array.from(columns).map(c => `"${c}"`).join(', ')}) VALUES (${placeholders})`;
      
      for (const row of results) {
        const values = Array.from(columns).map(col => {
          // Find original key that matches sanitized column
          const originalKey = Object.keys(row).find(k => sanitizeColumnName(k) === col);
          return row[originalKey] || null;
        });
        await dbManager.run(userId, sql, values);
      }
    };

    await insertData();

    // Clean up uploaded file
    fs.unlinkSync(file.path);

    res.json({
      message: 'File uploaded and table created successfully',
      tableName,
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
