/**
 * QueryCraft AST-to-SQL Compiler POC
 * This module demonstrates the transition from demo-level SQL rebuilding 
 * to a formal compilation of the frontend graph state (AST).
 */

class SqlCompiler {
  constructor(dialect = 'postgres') {
    this.dialect = dialect;
    this.params = [];
  }

  /**
   * Main compilation entry point.
   * @param {Object} ast The structured JSON from the frontend.
   * @returns {Object} { sql: string, params: Array }
   */
  compile(ast) {
    this.params = [];
    const { select, from, where, limit, orderBy, groupBy, distinct } = ast;

    if (!from) throw new Error("AST Validation Error: Missing 'from' clause.");

    let sql = `SELECT ${distinct ? 'DISTINCT ' : ''}${this._compileSelect(select)} `;
    sql += `FROM "${from}" `;
    
    if (where && where.length > 0) {
      sql += `WHERE ${this._compileWhere(where)} `;
    }

    if (groupBy) {
      sql += `GROUP BY "${groupBy}" `;
    }

    if (orderBy) {
      sql += `ORDER BY "${orderBy.column}" ${orderBy.order === 'DESC' ? 'DESC' : 'ASC'} `;
    }

    const finalLimit = Math.min(parseInt(limit) || 100, 500);
    sql += `LIMIT ${finalLimit}`;

    return { sql: sql.trim(), params: this.params };
  }

  _compileSelect(select) {
    if (!select || select.length === 0) return '*';
    return select.map(c => c === '*' ? '*' : `"${c}"`).join(', ');
  }

  _compileWhere(conditions) {
    return conditions.map((cond, i) => {
      const logic = i === 0 ? '' : (cond.logic || 'AND') + ' ';
      this.params.push(cond.value);
      return `${logic}"${cond.column}" ${cond.operator || '='} $${this.params.length}`;
    }).join(' ');
  }
}

// Example Usage:
const exampleAST = {
  from: "users",
  select: ["id", "email"],
  where: [
    { column: "status", operator: "=", value: "active" },
    { column: "created_at", operator: ">", value: "2024-01-01", logic: "AND" }
  ],
  limit: 50,
  orderBy: { column: "id", order: "DESC" }
};

try {
  const compiler = new SqlCompiler();
  const { sql, params } = compiler.compile(exampleAST);
  console.log("--- COMPILER POC OUTPUT ---");
  console.log("SQL:", sql);
  console.log("Parameters:", params);
} catch (e) {
  console.error(e.message);
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SqlCompiler };
}
