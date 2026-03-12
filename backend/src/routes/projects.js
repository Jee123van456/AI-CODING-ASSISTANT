const express = require('express');
const router = express.Router();
const { query } = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { validateProject, validateUUID } = require('../middleware/validators');

// GET /api/projects - Get all user projects
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { status = 'active', page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
 
    const result = await query(
      `SELECT p.*, 
              COUNT(DISTINCT f.id) as file_count,
              COUNT(DISTINCT c.id) as chat_count
       FROM projects p
       LEFT JOIN files f ON f.project_id = p.id
       LEFT JOIN chats c ON c.project_id = p.id
       WHERE p.user_id = $1 AND p.status = $2
       GROUP BY p.id
       ORDER BY p.updated_at DESC
       LIMIT $3 OFFSET $4`,
      [req.user.id, status, limit, offset]
    );

    const countResult = await query(
      'SELECT COUNT(*) FROM projects WHERE user_id = $1 AND status = $2',
      [req.user.id, status]
    );

    res.json({
      projects: result.rows,
      pagination: {
        total: parseInt(countResult.rows[0].count),
        page: parseInt(page),
        limit: parseInt(limit),
      }
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/projects - Create project
router.post('/', authenticate, validateProject, async (req, res, next) => {
  try {
    const { name, description, language = 'javascript' } = req.body;

    const result = await query(
      `INSERT INTO projects (user_id, name, description, language)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [req.user.id, name, description, language]
    );

    const project = result.rows[0];

    // Create default file based on language
    const defaultFiles = {
      javascript: { name: 'index.js', content: '// Start coding here\nconsole.log("Hello, World!");\n' },
      python: { name: 'main.py', content: '# Start coding here\nprint("Hello, World!")\n' },
      html: { name: 'index.html', content: '<!DOCTYPE html>\n<html>\n<head><title>My App</title></head>\n<body>\n  <h1>Hello, World!</h1>\n</body>\n</html>\n' },
      react: { name: 'App.jsx', content: 'function App() {\n  return <div>Hello, World!</div>;\n}\n\nexport default App;\n' },
      java: { name: 'Main.java', content: 'public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello, World!");\n  }\n}\n' },
      cpp: { name: 'main.cpp', content: '#include <iostream>\n\nint main() {\n  std::cout << "Hello, World!" << std::endl;\n  return 0;\n}\n' },
    };

    const defaultFile = defaultFiles[language] || defaultFiles.javascript;
    await query(
      `INSERT INTO files (project_id, filename, content, language, filepath)
       VALUES ($1, $2, $3, $4, '/')`,
      [project.id, defaultFile.name, defaultFile.content, language]
    );

    res.status(201).json({ project, message: 'Project created successfully' });
  } catch (error) {
    next(error);
  }
});

// GET /api/projects/:id - Get project details
router.get('/:id', authenticate, validateUUID, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT p.*, 
              COUNT(DISTINCT f.id) as file_count,
              COUNT(DISTINCT c.id) as chat_count
       FROM projects p
       LEFT JOIN files f ON f.project_id = p.id
       LEFT JOIN chats c ON c.project_id = p.id
       WHERE p.id = $1 AND p.user_id = $2
       GROUP BY p.id`,
      [req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Get files
    const filesResult = await query(
      'SELECT id, filename, filepath, language, size_bytes, created_at, updated_at FROM files WHERE project_id = $1 ORDER BY filepath, filename',
      [req.params.id]
    );

    res.json({ ...result.rows[0], files: filesResult.rows });
  } catch (error) {
    next(error);
  }
});

// PUT /api/projects/:id - Update project
router.put('/:id', authenticate, validateUUID, validateProject, async (req, res, next) => {
  try {
    const { name, description, language, status } = req.body;

    const result = await query(
      `UPDATE projects 
       SET name = COALESCE($1, name), 
           description = COALESCE($2, description),
           language = COALESCE($3, language),
           status = COALESCE($4, status),
           updated_at = NOW()
       WHERE id = $5 AND user_id = $6
       RETURNING *`,
      [name, description, language, status, req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }

    res.json({ project: result.rows[0], message: 'Project updated successfully' });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/projects/:id - Soft delete project
router.delete('/:id', authenticate, validateUUID, async (req, res, next) => {
  try {
    const result = await query(
      `UPDATE projects SET status = 'deleted', updated_at = NOW()
       WHERE id = $1 AND user_id = $2 RETURNING id`,
      [req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }

    res.json({ message: 'Project deleted successfully' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
