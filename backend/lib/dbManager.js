const { Pool } = require('pg');

// Standard PostgreSQL configuration from environment
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/querycraft',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

class DbManager {
  /**
   * Execute a query with tenant-level isolation (RLS).
   * @param {string} tenantId 
   * @param {Function} callback (client) => Promise
   */
  async withTenant(tenantId, callback) {
    const client = await pool.connect();
    try {
      // Set the session variable for Row Level Security (RLS)
      await client.query(`SET app.current_tenant_id = '${tenantId}'`);
      return await callback(client);
    } finally {
      client.release();
    }
  }

  async run(tenantId, sql, params = []) {
    return this.withTenant(tenantId, async (client) => {
      const res = await client.query(sql, params);
      return { lastID: null, changes: res.rowCount }; // PostgreSQL doesn't have lastID like SQLite
    });
  }

  async all(tenantId, sql, params = []) {
    return this.withTenant(tenantId, async (client) => {
      const res = await client.query(sql, params);
      return res.rows;
    });
  }

  async get(tenantId, sql, params = []) {
    return this.withTenant(tenantId, async (client) => {
      const res = await client.query(sql, params);
      return res.rows[0];
    });
  }

  async dropTable(tenantId, tableName) {
    return this.withTenant(tenantId, async (client) => {
      // Direct SQL for DDL, but scoped via RLS indirectly (or directly in the call)
      // Note: RLS usually affects DML (SELECT/INSERT/UPDATE/DELETE). 
      // For DDL like DROP, we rely on the tenant isolation in the app logic.
      await client.query(`DROP TABLE IF EXISTS "${tableName}"`);
    });
  }
}

module.exports = new DbManager();
