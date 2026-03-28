const express = require('express');
const dbManager = require('../lib/dbManager');

const router = express.Router();

/**
 * GET /table/preview/:tableName
 * Fetches the first 10 rows for UI preview.
 */
router.get('/preview/:tableName', async (req, res) => {
  const { tableName } = req.params;
  const tenantId = req.headers['x-tenant-id'] || 'default';

  try {
    const rows = await dbManager.all(tenantId, `SELECT * FROM "${tableName}" LIMIT 10`);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch preview', details: error.message });
  }
});

const sqlCompiler = require('../lib/SqlCompiler');

const { validateAst } = require('../lib/AstValidator');

router.post('/run', validateAst, async (req, res) => {
  const tenantId = req.headers['x-tenant-id'] || 'default';
  const userId = req.user.userId;
  const startTime = Date.now();
  
  try {
    const { sql, params } = sqlCompiler.compile(req.body);

    const queryPromise = dbManager.all(tenantId, sql, params);
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Query execution timeout (5s)')), 5000);
    });

    const results = await Promise.race([queryPromise, timeoutPromise]);
    const duration = Date.now() - startTime;

    // Log success
    await dbManager.run(tenantId, 
      'INSERT INTO query_runs (tenant_id, user_id, status, execution_time_ms) VALUES ($1, $2, $3, $4)',
      [tenantId, userId, 'success', duration]
    );

    res.json({ sql, results, rowCount: (results || []).length });
  } catch (error) {
    const duration = Date.now() - startTime;
    // Log failure
    await dbManager.run(tenantId, 
      'INSERT INTO query_runs (tenant_id, user_id, status, execution_time_ms, error_message) VALUES ($1, $2, $3, $4, $5)',
      [tenantId, userId, 'failed', duration, error.message]
    ).catch(e => console.error('Logging failed:', e));

    console.error('Query Run Error:', error);
    res.status(400).json({ 
      error: 'Query compilation or execution failed', 
      details: error.message 
    });
  }
});

// Get query execution history
router.get('/history', async (req, res) => {
  const tenantId = req.headers['x-tenant-id'];
  try {
    const history = await dbManager.all(tenantId, 
      'SELECT * FROM query_runs WHERE tenant_id = $1 ORDER BY created_at DESC LIMIT 50', 
      [tenantId]
    );
    res.json(history);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

/**
 * GET /tables
 * List available tables for the tenant (scoped by RLS).
 */
router.get('/tables', async (req, res) => {
  const tenantId = req.headers['x-tenant-id'] || 'default';
  try {
    const tables = await dbManager.all(tenantId, 
      "SELECT table_name as name FROM information_schema.tables WHERE table_schema = 'public'"
    );
    res.json(tables.map(t => t.name));
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch tables', details: error.message });
  }
});

router.delete('/tables/:name', async (req, res) => {
  const { name } = req.params;
  const tenantId = req.headers['x-tenant-id'] || 'default';
  
  try {
    await dbManager.dropTable(tenantId, name);
    res.json({ message: `Table "${name}" deleted successfully.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

module.exports = router;
