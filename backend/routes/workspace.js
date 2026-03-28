const express = require('express');
const dbManager = require('../lib/dbManager');
const router = express.Router();

// List workspaces for the authenticated tenant
router.get('/', async (req, res) => {
  const tenantId = req.headers['x-tenant-id'];
  try {
    const workspaces = await dbManager.all(tenantId, 
      'SELECT * FROM workspaces WHERE tenant_id = $1 ORDER BY created_at DESC', 
      [tenantId]
    );
    res.json(workspaces);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch workspaces' });
  }
});

// Create a new workspace
router.post('/', async (req, res) => {
  const tenantId = req.headers['x-tenant-id'];
  const userId = req.user.userId;
  const { name } = req.body;

  if (!name) return res.status(400).json({ error: 'Workspace name is required' });

  try {
    const results = await dbManager.all(tenantId, 
      'INSERT INTO workspaces (tenant_id, user_id, name) VALUES ($1, $2, $3) RETURNING *', 
      [tenantId, userId, name]
    );
    res.status(201).json(results[0]);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create workspace' });
  }
});

// Delete a workspace
router.delete('/:id', async (req, res) => {
  const tenantId = req.headers['x-tenant-id'];
  const workspaceId = req.params.id;

  try {
    await dbManager.run(tenantId, 'DELETE FROM workspaces WHERE id = $1', [workspaceId]);
    res.json({ message: 'Workspace deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete workspace' });
  }
});

// Get queries (tabs) for a workspace
router.get('/:id/queries', async (req, res) => {
  const tenantId = req.headers['x-tenant-id'];
  const workspaceId = req.params.id;

  try {
    const queries = await dbManager.all(tenantId, 
      'SELECT * FROM queries WHERE workspace_id = $1 ORDER BY created_at DESC', 
      [workspaceId]
    );
    res.json(queries);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch queries' });
  }
});

// Save/Update a query (tab)
router.post('/:id/queries', async (req, res) => {
  const tenantId = req.headers['x-tenant-id'];
  const userId = req.user.userId;
  const workspaceId = req.params.id;
  const { id, name, nodes, edges } = req.body;

  if (!name || !nodes || !edges) {
    return res.status(400).json({ error: 'Name, nodes, and edges are required' });
  }

  try {
    const nodesJson = JSON.stringify(nodes);
    const edgesJson = JSON.stringify(edges);

    if (id) {
      // Update existing query (Scoped by workspace_id and RLS)
      await dbManager.run(tenantId,
        'UPDATE queries SET name = $1, nodes_json = $2, edges_json = $3 WHERE id = $4 AND workspace_id = $5',
        [name, nodesJson, edgesJson, id, workspaceId]
      );
      res.json({ id, name, workspace_id: workspaceId });
    } else {
      // Create new query
      const results = await dbManager.all(tenantId,
        'INSERT INTO queries (tenant_id, user_id, workspace_id, name, nodes_json, edges_json) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
        [tenantId, userId, workspaceId, name, nodesJson, edgesJson]
      );
      res.status(201).json({ id: results[0].id, name, workspace_id: workspaceId });
    }
  } catch (error) {
    console.error('Save query error:', error);
    res.status(500).json({ error: 'Failed to save query' });
  }
});

module.exports = router;
