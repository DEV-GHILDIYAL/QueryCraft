export const generateQueryJson = (nodes, edges, startNode = null) => {
  if (nodes.length === 0) return null;

  const selectNode = startNode || nodes.find(n => n.type === 'SELECT');
  if (!selectNode) return null;

  const getNextNode = (currentNodeId) => {
    const edge = edges.find(e => e.source === currentNodeId);
    return edge ? nodes.find(n => n.id === edge.target) : null;
  };

  const getConnectedToHandle = (nodeId, handleId) => {
    const edge = edges.find(e => e.target === nodeId && e.targetHandle === handleId);
    return edge ? nodes.find(n => n.id === edge.source) : null;
  };

  const query = {
    select: selectNode.data.columns ? selectNode.data.columns.split(',').map(c => c.trim()) : ['*'],
    distinct: false,
    table: null,
    joins: [],
    where: [],
    groupBy: null,
    having: [],
    orderBy: null,
    limit: 500,
    aggregates: [],
    union: null
  };

  // ... (helper functions same as before)

  while (currentNode && !visited.has(currentNode.id)) {
    visited.add(currentNode.id);

    if (currentNode.type === 'FROM') {
      query.table = currentNode.data.table;
    } else if (currentNode.type === 'DISTINCT') {
      query.distinct = true;
    } else if (currentNode.type === 'WHERE') {
      if (currentNode.data.column && currentNode.data.value) {
        query.where.push({
          column: currentNode.data.column,
          operator: currentNode.data.operator || '=',
          value: currentNode.data.value
        });
      }
    } else if (currentNode.type === 'LIMIT') {
      query.limit = parseInt(currentNode.data.limit) || 500;
    } else if (currentNode.type === 'ORDER') {
      if (currentNode.data.column) {
        query.orderBy = { column: currentNode.data.column, order: currentNode.data.order || 'ASC' };
      }
    } else if (currentNode.type === 'GROUP') {
      if (currentNode.data.column) {
        query.groupBy = currentNode.data.column;
      }
    } else if (currentNode.type === 'HAVING') {
      if (currentNode.data.aggregate && currentNode.data.value) {
        query.having.push({
          aggregate: currentNode.data.aggregate,
          operator: currentNode.data.operator || '>',
          value: currentNode.data.value
        });
      }
    } else if (currentNode.type === 'JOIN') {
      const secondaryFrom = getConnectedToHandle(currentNode.id, 'right');
      if (secondaryFrom && secondaryFrom.type === 'FROM') {
        query.joins.push({
          type: currentNode.data.type || 'INNER',
          table: secondaryFrom.data.table,
          on: { left: currentNode.data.leftCol, right: currentNode.data.rightCol }
        });
      }
    } else if (currentNode.type === 'AGGREGATE') {
      if (currentNode.data.column && currentNode.data.func) {
        query.aggregates.push({
          func: currentNode.data.func,
          column: currentNode.data.column
        });
      }
    } else if (currentNode.type === 'UNION') {
      const bottomNode = getConnectedToHandle(currentNode.id, 'bottom');
      if (bottomNode) {
        // Find the SELECT node at the start of the bottom chain
        let subSelect = bottomNode;
        const subVisited = new Set();
        while (subSelect && subSelect.type !== 'SELECT' && !subVisited.has(subSelect.id)) {
          subVisited.add(subSelect.id);
          const edge = edges.find(e => e.target === subSelect.id && e.targetHandle !== 'bottom');
          subSelect = edge ? nodes.find(n => n.id === edge.source) : null;
        }
        if (subSelect && subSelect.type === 'SELECT') {
           query.union = {
             mode: currentNode.data.mode || 'UNION',
             query: generateQueryJson(nodes, edges, subSelect) // Recursive call with start node
           };
        }
      }
    }

    currentNode = getNextNode(currentNode.id);
  }

  return query;
};
