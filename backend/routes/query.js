const express = require('express');
const dbManager = require('../lib/dbManager');

const router = express.Router();

/**
 * GET /table/preview/:tableName
 * Fetches the first 10 rows for UI preview.
 */
router.get('/preview/:tableName', async (req, res) => {
  const { tableName } = req.params;
  const userId = req.headers['x-user-id'] || 'default';

  try {
    const rows = await dbManager.all(userId, `SELECT * FROM "${tableName}" LIMIT 10`);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch preview', details: error.message });
  }
});

/**
 * POST /run
 * Executes a query built from JSON blocks.
 * Structure: { table, select: [], where: [], limit: 500, orderBy: { column: '', order: 'ASC' } }
 */
const buildSql = async (query, userId, dbManager) => {
  const { table, select, where, limit, orderBy, groupBy, joins, aggregates, distinct, having, union } = query;

  if (!table) return { error: 'No table selected' };

  try {
    const columns = await dbManager.all(userId, `PRAGMA table_info("${table}")`);
    const validColumns = columns.map(c => c.name);

    if (validColumns.length === 0) {
      return { error: `Table "${table}" not found` };
    }

    let selectList = '*';
    if (Array.isArray(select) && select.length > 0) {
      const filtered = select.filter(c => c === '*' || validColumns.includes(c));
      selectList = filtered.length > 0 ? filtered.map(c => c === '*' ? '*' : `"${c}"`).join(', ') : '*';
    }

    if (aggregates && Array.isArray(aggregates)) {
      aggregates.forEach(agg => {
        if (agg.func && agg.column && (agg.column === '*' || validColumns.includes(agg.column))) {
          const col = agg.column === '*' ? '*' : `"${agg.column}"`;
          if (selectList === '*') selectList = '';
          if (selectList !== '') selectList += ', ';
          selectList += `${agg.func}(${col}) as "${agg.func.toLowerCase()}_${agg.column.replace(/[^a-zA-Z0-9]/g, '_')}"`;
        }
      });
    }

    // If after adding aggregates, selectList is empty, default to '*'
    if (selectList === '') {
      selectList = '*';
    }

    let sql = `SELECT ${distinct ? 'DISTINCT ' : ''}${selectList} FROM "${table}"`;

    if (joins && Array.isArray(joins)) {
      const allTables = (await dbManager.all(userId, "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")).map(t => t.name);
      for (const j of joins) {
        if (j.table && j.on && j.on.left && j.on.right) {
          // Basic validation for join table existence
          if (!allTables.includes(j.table)) {
            return { error: `Join table "${j.table}" not found.` };
          }
          // Note: Column validation for join conditions is more complex and omitted for MVP
          sql += ` ${j.type || 'INNER'} JOIN "${j.table}" ON "${table}"."${j.on.left}" = "${j.table}"."${j.on.right}"`;
        } else {
          return { error: 'Invalid join structure. Requires table, on.left, and on.right.' };
        }
      }
    }

    const params = [];

    if (where && Array.isArray(where) && where.length > 0) {
      const conditions = [];
      where.forEach((cond, index) => {
        if (validColumns.includes(cond.column)) {
          const operator = ['=', '!=', '>', '<', '>=', '<=', 'LIKE'].includes(cond.operator) ? cond.operator : '=';
          const logic = (index === 0) ? '' : (cond.logic === 'OR' ? ' OR ' : ' AND ');
          conditions.push(`${logic}"${cond.column}" ${operator} ?`);
          params.push(cond.value);
        }
      });
      if (conditions.length > 0) {
        sql += ` WHERE ${conditions.join('')}`;
      }
    }

    // GROUP BY
    if (groupBy && validColumns.includes(groupBy)) {
      sql += ` GROUP BY "${groupBy}"`;
    }

    // ORDER BY
    if (orderBy && validColumns.includes(orderBy.column)) {
      const direction = (orderBy.order === 'DESC') ? 'DESC' : 'ASC';
      sql += ` ORDER BY "${orderBy.column}" ${direction}`;
    }

    // LIMIT (Hard Cap at 500)
    const finalLimit = Math.min(parseInt(limit) || 500, 500);
    sql += ` LIMIT ${finalLimit}`;

    // 3. Execute with 3s Timeout (Promise.race)
    const queryPromise = dbManager.all(userId, sql, params);
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Query execution timeout (3s)')), 3000);
    });

    const results = await Promise.race([queryPromise, timeoutPromise]);

    res.json({
      sql, // Returning generated SQL for visibility
      results,
      rowCount: results.length
    });

  } catch (error) {
    console.error('Query Error:', error);
    res.status(500).json({ 
      error: 'Query execution failed', 
      details: error.message,
      sql: error.sql // Might be undefined if failed before generation
    });
  }
});

/**
 * GET /tables
 * List available tables for the user.
 */
router.get('/tables', async (req, res) => {
  const userId = req.headers['x-user-id'] || 'default';
  try {
    const tables = await dbManager.all(userId, "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
    res.json(tables.map(t => t.name));
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch tables', details: error.message });
  }
});

router.delete('/tables/:name', async (req, res) => {
  const { name } = req.params;
  const userId = req.headers['x-user-id'] || 'default';
  
  try {
    await dbManager.dropTable(userId, name);
    res.json({ message: `Table "${name}" deleted successfully.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
