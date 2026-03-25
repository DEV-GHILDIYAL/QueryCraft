const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const DATA_DIR = path.join(__dirname, '../data');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

class DbManager {
  constructor() {
    this.connections = new Map(); // userId -> sqlite3.Database
  }

  /**
   * Get or create a database connection for a specific user.
   * @param {string|number} userId 
   * @returns {Promise<sqlite3.Database>}
   */
  async getConnection(userId) {
    if (this.connections.has(userId)) {
      return this.connections.get(userId);
    }

    const dbPath = path.join(DATA_DIR, `user_${userId}.db`);
    
    return new Promise((resolve, reject) => {
      const db = new sqlite3.Database(dbPath, (err) => {
        if (err) {
          console.error(`Error connecting to database for user ${userId}:`, err);
          return reject(err);
        }
        
        this.connections.set(userId, db);
        resolve(db);
      });
    });
  }

  /**
   * Run a query on a user's database.
   * @param {string|number} userId 
   * @param {string} sql 
   * @param {Array} params 
   * @returns {Promise<any>}
   */
  async run(userId, sql, params = []) {
    const db = await this.getConnection(userId);
    return new Promise((resolve, reject) => {
      db.run(sql, params, function(err) {
        if (err) return reject(err);
        resolve({ lastID: this.lastID, changes: this.changes });
      });
    });
  }

  /**
   * Fetch all rows for a query.
   * @param {string|number} userId 
   * @param {string} sql 
   * @param {Array} params 
   * @returns {Promise<Array>}
   */
  async all(userId, sql, params = []) {
    const db = await this.getConnection(userId);
    return new Promise((resolve, reject) => {
      db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }

  async dropTable(userId, tableName) {
    const db = await this.getConnection(userId);
    return new Promise((resolve, reject) => {
      // Basic sanitization: already using template literal but with quotes for SQLite
      db.run(`DROP TABLE IF EXISTS "${tableName}"`, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }

  /**
   * Fetch a single row for a query.
   * @param {string|number} userId 
   * @param {string} sql 
   * @param {Array} params 
   * @returns {Promise<any>}
   */
  async get(userId, sql, params = []) {
    const db = await this.getConnection(userId);
    return new Promise((resolve, reject) => {
      db.get(sql, params, (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });
  }

  /**
   * Close a user's database connection.
   * @param {string|number} userId 
   */
  async closeConnection(userId) {
    if (this.connections.has(userId)) {
      const db = this.connections.get(userId);
      return new Promise((resolve, reject) => {
        db.close((err) => {
          if (err) return reject(err);
          this.connections.delete(userId);
          resolve();
        });
      });
    }
  }
}

module.exports = new DbManager();
