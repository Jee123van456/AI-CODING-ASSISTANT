const express = require('express');
const router = express.Router();
const { query, transaction } = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { validateFile } = require('../middleware/validators');

// GET /api/projects/:projectId/files - List all files
router.get('/:projectId/files', authenticate, async (req, res, next) => {
  try {
    // Verify project belongs to user
    const project = await query(
      'SELECT id FROM projects WHERE id = $1 AND user_id = $2',
      [req.params.projectId, req.user.id]
    );
    if (project.rows.length === 0) return res.status(404).json({ error: 'Project not found' });

    const result = await query(
      'SELECT id, filename, filepath, language, size_bytes, created_at, updated_at FROM files WHERE project_id = $1 ORDER BY filepath, filename',
      [req.params.projectId]
    );
    res.json({ files: result.rows });
  } catch (error) {
    next(error);
  }
});

// GET /api/projects/:projectId/files/:fileId - Get file with content
router.get('/:projectId/files/:fileId', authenticate, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT f.* FROM files f
       JOIN projects p ON p.id = f.project_id
       WHERE f.id = $1 AND f.project_id = $2 AND p.user_id = $3`,
      [req.params.fileId, req.params.projectId, req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'File not found' });
    res.json({ file: result.rows[0] });
  } catch (error) {
    next(error);
  }
});

// POST /api/projects/:projectId/files - Create file
router.post('/:projectId/files', authenticate, validateFile, async (req, res, next) => {
  try {
    const { filename, content = '', filepath = '/', language } = req.body;

    const project = await query(
      'SELECT id FROM projects WHERE id = $1 AND user_id = $2',
      [req.params.projectId, req.user.id]
    );
    if (project.rows.length === 0) return res.status(404).json({ error: 'Project not found' });

    const result = await query(
      `INSERT INTO files (project_id, filename, content, filepath, language, size_bytes)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [req.params.projectId, filename, content, filepath, language, Buffer.byteLength(content, 'utf8')]
    );

    // Update project updated_at
    await query('UPDATE projects SET updated_at = NOW() WHERE id = $1', [req.params.projectId]);

    res.status(201).json({ file: result.rows[0] });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'File already exists' });
    next(error);
  }
});

// PUT /api/projects/:projectId/files/:fileId - Update file content
router.put('/:projectId/files/:fileId', authenticate, async (req, res, next) => {
  try {
    const { content, filename } = req.body;
    const result = await transaction(async (client) => {
      // Get current file for versioning
      const current = await client.query(
        `SELECT f.* FROM files f
         JOIN projects p ON p.id = f.project_id
         WHERE f.id = $1 AND f.project_id = $2 AND p.user_id = $3`,
        [req.params.fileId, req.params.projectId, req.user.id]
      );
      if (current.rows.length === 0) throw Object.assign(new Error('File not found'), { status: 404 });

      const file = current.rows[0];

      // Save version
      const versionCount = await client.query(
        'SELECT COUNT(*) FROM file_versions WHERE file_id = $1',
        [file.id]
      );
      await client.query(
        'INSERT INTO file_versions (file_id, content, version_number, created_by) VALUES ($1, $2, $3, $4)',
        [file.id, file.content, parseInt(versionCount.rows[0].count) + 1, req.user.id]
      );

      // Update file
      const updated = await client.query(
        `UPDATE files 
         SET content = COALESCE($1, content), 
             filename = COALESCE($2, filename),
             size_bytes = COALESCE($3, size_bytes),
             updated_at = NOW()
         WHERE id = $4 RETURNING *`,
        [content, filename, content ? Buffer.byteLength(content, 'utf8') : null, file.id]
      );

      await client.query('UPDATE projects SET updated_at = NOW() WHERE id = $1', [req.params.projectId]);
      return updated.rows[0];
    });

    res.json({ file: result });
  } catch (error) {
    if (error.status === 404) return res.status(404).json({ error: error.message });
    next(error);
  }
});

// DELETE /api/projects/:projectId/files/:fileId
router.delete('/:projectId/files/:fileId', authenticate, async (req, res, next) => {
  try {
    const result = await query(
      `DELETE FROM files f USING projects p
       WHERE f.id = $1 AND f.project_id = $2 AND p.id = f.project_id AND p.user_id = $3
       RETURNING f.id`,
      [req.params.fileId, req.params.projectId, req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'File not found' });
    res.json({ message: 'File deleted' });
  } catch (error) {
    next(error);
  }
});

// GET /api/projects/:projectId/files/:fileId/versions - Get file versions
router.get('/:projectId/files/:fileId/versions', authenticate, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT fv.id, fv.version_number, fv.created_at, u.name as created_by_name
       FROM file_versions fv
       LEFT JOIN users u ON u.id = fv.created_by
       WHERE fv.file_id = $1
       ORDER BY fv.version_number DESC
       LIMIT 20`,
      [req.params.fileId]
    );
    res.json({ versions: result.rows });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
