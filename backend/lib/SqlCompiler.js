/**
 * QueryCraft Production SQL Compiler
 * Refactor of legacy BuildSql into a strict, validated AST engine.
 */

class SqlCompiler {
  constructor() {
    this.validOperators = ['=', '!=', '>', '<', '>=', '<=', 'LIKE', 'IN'];
    this.validAggregates = ['COUNT', 'SUM', 'AVG', 'MIN', 'MAX'];
  }

  /**
   * Compiles a Frontend AST into a safe PostgreSQL Query.
   * @param {Object} ast 
   * @returns {Object} { sql, params }
   */
  compile(ast) {
    const params = [];
    const sql = this._compileNode(ast, params);
    
    // Final Safety Wrapping: Add explicit statement_timeout if not already managed
    const finalSql = `SET statement_timeout = 5000; ${sql};`;
    
    return { sql: finalSql, params };
  }

  _compileNode(node, params) {
    if (!node || typeof node !== 'object') throw new Error('Invalid AST Node');
    
    const { type, table, select, where, limit, orderBy, groupBy, joins, aggregates, distinct, having, union } = node;

    if (!table) throw new Error('Missing target table in query definition');

    // 1. SELECT Clause
    let selectList = '*';
    if (Array.isArray(select) && select.length > 0) {
      selectList = select.map(c => c === '*' ? '*' : `"${c}"`).join(', ');
    }

    // 2. Aggregates
    if (aggregates && Array.isArray(aggregates)) {
      const aggStrings = aggregates.map(agg => {
        if (!this.validAggregates.includes(agg.func)) throw new Error(`Invalid aggregate function: ${agg.func}`);
        const col = agg.column === '*' ? '*' : `"${agg.column}"`;
        return `${agg.func}(${col}) as "${agg.func.toLowerCase()}_${agg.column.replace(/[^a-z0-9]/gi, '_')}"`;
      });
      if (selectList === '*') selectList = '';
      selectList = [selectList, ...aggStrings].filter(Boolean).join(', ');
    }

    let sql = `SELECT ${distinct ? 'DISTINCT ' : ''}${selectList} FROM "${table}"`;

    // 3. JOINs (Safety: Max 5 joins)
    if (joins && Array.isArray(joins)) {
      if (joins.length > 5) throw new Error('Maximum join depth exceeded');
      for (const j of joins) {
        const joinType = (j.type || 'INNER').toUpperCase();
        if (!['INNER', 'LEFT', 'RIGHT', 'FULL'].includes(joinType)) throw new Error(`Invalid join type: ${joinType}`);
        
        // Safety: Explicit ON condition required to prevent Cartesian products
        if (!j.on || !j.on.left || !j.on.right) throw new Error(`Missing JOIN condition for table: ${j.table}`);
        
        sql += ` ${joinType} JOIN "${j.table}" ON "${table}"."${j.on.left}" = "${j.table}"."${j.on.right}"`;
      }
    }

    // 4. WHERE Clause (Recursive parameterization)
    if (where && Array.isArray(where) && where.length > 0) {
      const conditions = where.map((cond, i) => {
        if (!this.validOperators.includes(cond.operator)) throw new Error(`Invalid operator: ${cond.operator}`);
        
        params.push(cond.value);
        const placeholder = `$${params.length}`;
        const logic = (i === 0) ? '' : (cond.logic === 'OR' ? ' OR ' : ' AND ');
        
        return `${logic}"${cond.column}" ${cond.operator} ${placeholder}`;
      }).join('');
      
      sql += ` WHERE ${conditions}`;
    }

    // 5. GROUP BY / HAVING
    if (groupBy) {
      sql += ` GROUP BY "${groupBy}"`;
      if (having && Array.isArray(having) && having.length > 0) {
        const havingConds = having.map(h => {
          if (!this.validAggregates.includes(h.aggregate)) throw new Error(`Invalid HAVING aggregate: ${h.aggregate}`);
          params.push(h.value);
          return `${h.aggregate}("${h.column || '*'}") ${h.operator || '>'} $${params.length}`;
        });
        sql += ` HAVING ${havingConds.join(' AND ')}`;
      }
    }

    // 6. ORDER BY
    if (orderBy && orderBy.column) {
      const order = (orderBy.order || 'ASC').toUpperCase();
      sql += ` ORDER BY "${orderBy.column}" ${order === 'DESC' ? 'DESC' : 'ASC'}`;
    }

    // 7. LIMIT (SaaS Constraint)
    const finalLimit = Math.min(parseInt(limit) || 100, 1000);
    sql += ` LIMIT ${finalLimit}`;

    // 8. UNIONS (Recursive)
    if (union && union.query) {
      const mode = (union.mode || 'UNION').toUpperCase();
      if (!['UNION', 'UNION ALL'].includes(mode)) throw new Error('Invalid UNION mode');
      const subSql = this._compileNode(union.query, params);
      sql = `(${sql}) ${mode} (${subSql})`;
    }

    return sql;
  }
}

module.exports = new SqlCompiler();
