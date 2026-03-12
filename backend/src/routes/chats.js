const express = require('express');
const router = express.Router();
const { query } = require('../config/database');
const { authenticate } = require('../middleware/auth');

// GET /api/chats - Get user's chat history
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { projectId, page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE c.user_id = $1';
    let params = [req.user.id, limit, offset];

    if (projectId) {
      whereClause += ' AND c.project_id = $4';
      params.push(projectId);
    }

    const result = await query(
      `SELECT c.*, p.name as project_name 
       FROM chats c
       LEFT JOIN projects p ON p.id = c.project_id
       ${whereClause}
       ORDER BY c.created_at DESC
       LIMIT $2 OFFSET $3`,
      params
    );

    res.json({ chats: result.rows });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/chats/:id
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    await query('DELETE FROM chats WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    res.json({ message: 'Chat deleted' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
