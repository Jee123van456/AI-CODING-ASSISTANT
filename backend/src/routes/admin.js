const express = require('express');
const router = express.Router();
const { query } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate, authorize('admin'));

// GET /api/admin/users - List all users with stats
router.get('/users', async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = '';
    let params = [limit, offset];

    if (search) {
      whereClause = `WHERE (u.name ILIKE $3 OR u.email ILIKE $3)`;
      params.push(`%${search}%`);
    }

    const result = await query(
      `SELECT u.id, u.name, u.email, u.role, u.is_active, u.created_at, u.last_login,
              COUNT(DISTINCT p.id) as project_count,
              COALESCE(SUM(tu.tokens_used), 0) as total_tokens,
              COALESCE(SUM(tu.cost_usd)::numeric(10,4), 0) as total_cost
       FROM users u
       LEFT JOIN projects p ON p.user_id = u.id
       LEFT JOIN token_usage tu ON tu.user_id = u.id
       ${whereClause}
       GROUP BY u.id
       ORDER BY u.created_at DESC
       LIMIT $1 OFFSET $2`,
      params
    );

    const countResult = await query(`SELECT COUNT(*) FROM users u ${whereClause}`, search ? [`%${search}%`] : []);

    res.json({
      users: result.rows,
      pagination: { total: parseInt(countResult.rows[0].count), page: parseInt(page), limit: parseInt(limit) }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/admin/stats - Platform stats
router.get('/stats', async (req, res, next) => {
  try {
    const [users, projects, tokens, dailyUsage] = await Promise.all([
      query('SELECT COUNT(*) as total, COUNT(CASE WHEN is_active THEN 1 END) as active FROM users'),
      query("SELECT COUNT(*) as total, COUNT(CASE WHEN status='active' THEN 1 END) as active FROM projects"),
      query('SELECT COALESCE(SUM(tokens_used), 0) as total_tokens, COALESCE(SUM(cost_usd), 0) as total_cost FROM token_usage'),
      query(`SELECT DATE(created_at) as date, COUNT(DISTINCT user_id) as active_users, SUM(tokens_used) as tokens 
             FROM token_usage WHERE created_at > NOW() - INTERVAL '30 days'
             GROUP BY DATE(created_at) ORDER BY date DESC LIMIT 30`),
    ]);

    res.json({
      users: users.rows[0],
      projects: projects.rows[0],
      tokens: tokens.rows[0],
      dailyUsage: dailyUsage.rows,
    });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/admin/users/:id/toggle - Toggle user active status
router.patch('/users/:id/toggle', async (req, res, next) => {
  try {
    const result = await query(
      'UPDATE users SET is_active = NOT is_active WHERE id = $1 AND role != $2 RETURNING id, is_active',
      [req.params.id, 'admin']
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'User not found or cannot modify admin' });
    res.json({ message: `User ${result.rows[0].is_active ? 'activated' : 'deactivated'}`, user: result.rows[0] });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/admin/users/:id - Delete user
router.delete('/users/:id', async (req, res, next) => {
  try {
    if (req.params.id === req.user.id) return res.status(400).json({ error: 'Cannot delete yourself' });
    const result = await query(
      "DELETE FROM users WHERE id = $1 AND role != 'admin' RETURNING id",
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'User not found or cannot delete admin' });
    res.json({ message: 'User deleted' });
  } catch (error) {
    next(error);
  }
});

// GET /api/admin/usage - AI usage report
router.get('/usage', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT u.name, u.email, 
              COUNT(tu.id) as requests,
              SUM(tu.tokens_used) as tokens,
              SUM(tu.cost_usd) as cost
       FROM token_usage tu
       JOIN users u ON u.id = tu.user_id
       GROUP BY u.id, u.name, u.email
       ORDER BY tokens DESC
       LIMIT 50`
    );
    res.json({ usage: result.rows });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
