const express = require('express');
const { run, all, get } = require('../lib/masterDb');
const router = express.Router();

// List workspaces for the authenticated user
router.get('/', async (req, res) => {
  const userId = req.user.userId;
  try {
    const workspaces = await all('SELECT * FROM workspaces WHERE user_id = ? ORDER BY created_at DESC', [userId]);
    res.json(workspaces);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch workspaces' });
  }
});

// Create a new workspace
router.post('/', async (req, res) => {
  const userId = req.user.userId;
  const { name } = req.body;

  if (!name) return res.status(400).json({ error: 'Workspace name is required' });

  try {
    const result = await run('INSERT INTO workspaces (user_id, name) VALUES (?, ?)', [userId, name]);
    res.status(201).json({ id: result.lastID, name, user_id: userId });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create workspace' });
  }
});

// Delete a workspace
router.delete('/:id', async (req, res) => {
  const userId = req.user.userId;
  const workspaceId = req.params.id;

  try {
    // Verify ownership
    const workspace = await get('SELECT * FROM workspaces WHERE id = ? AND user_id = ?', [workspaceId, userId]);
    if (!workspace) return res.status(404).json({ error: 'Workspace not found' });

    await run('DELETE FROM workspaces WHERE id = ?', [workspaceId]);
    res.json({ message: 'Workspace deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete workspace' });
  }
});

// Get queries (tabs) for a workspace
router.get('/:id/queries', async (req, res) => {
  const userId = req.user.userId;
  const workspaceId = req.params.id;

  try {
    // Verify workspace ownership
    const workspace = await get('SELECT * FROM workspaces WHERE id = ? AND user_id = ?', [workspaceId, userId]);
    if (!workspace) return res.status(404).json({ error: 'Workspace not found or unauthorized' });

    const queries = await all('SELECT * FROM queries WHERE workspace_id = ? ORDER BY created_at DESC', [workspaceId]);
    res.json(queries);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch queries' });
  }
});

// Save/Update a query (tab)
router.post('/:id/queries', async (req, res) => {
  const userId = req.user.userId;
  const workspaceId = req.params.id;
  const { id, name, nodes, edges } = req.body;

  if (!name || !nodes || !edges) {
    return res.status(400).json({ error: 'Name, nodes, and edges are required' });
  }

  try {
    // Verify workspace ownership
    const workspace = await get('SELECT * FROM workspaces WHERE id = ? AND user_id = ?', [workspaceId, userId]);
    if (!workspace) return res.status(404).json({ error: 'Workspace not found or unauthorized' });

    const nodesJson = JSON.stringify(nodes);
    const edgesJson = JSON.stringify(edges);

    if (id) {
      // Update existing query
      await run(
        'UPDATE queries SET name = ?, nodes_json = ?, edges_json = ? WHERE id = ? AND workspace_id = ?',
        [name, nodesJson, edgesJson, id, workspaceId]
      );
      res.json({ id, name, workspace_id: workspaceId });
    } else {
      // Create new query
      const result = await run(
        'INSERT INTO queries (workspace_id, name, nodes_json, edges_json) VALUES (?, ?, ?, ?)',
        [workspaceId, name, nodesJson, edgesJson]
      );
      res.status(201).json({ id: result.lastID, name, workspace_id: workspaceId });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to save query' });
  }
});

module.exports = router;
