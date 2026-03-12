const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { aiRateLimiter } = require('../middleware/rateLimiter');
const { validateAIRequest } = require('../middleware/validators');
const aiService = require('../services/aiService');
const { logger } = require('../utils/logger');

// Apply auth + rate limiting to all AI routes
router.use(authenticate, aiRateLimiter);

// POST /api/ai/generate - Generate code
router.post('/generate', validateAIRequest, async (req, res, next) => {
  try {
    const { prompt, language = 'javascript', projectId } = req.body;
    if (!prompt) return res.status(400).json({ error: 'Prompt required' });

    const result = await aiService.generateCode(prompt, language, req.user.id, projectId);
    res.json(result);
  } catch (error) {
    logger.error('AI generate error:', error);
    next(error);
  }
});

// POST /api/ai/explain - Explain code
router.post('/explain', validateAIRequest, async (req, res, next) => {
  try {
    const { code, language = 'javascript', projectId } = req.body;
    if (!code) return res.status(400).json({ error: 'Code required' });

    const result = await aiService.explainCode(code, language, req.user.id, projectId);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// POST /api/ai/debug - Debug code
router.post('/debug', validateAIRequest, async (req, res, next) => {
  try {
    const { code, language = 'javascript', projectId } = req.body;
    if (!code) return res.status(400).json({ error: 'Code required' });

    const result = await aiService.debugCode(code, language, req.user.id, projectId);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// POST /api/ai/optimize - Optimize code
router.post('/optimize', validateAIRequest, async (req, res, next) => {
  try {
    const { code, language = 'javascript', projectId } = req.body;
    if (!code) return res.status(400).json({ error: 'Code required' });

    const result = await aiService.optimizeCode(code, language, req.user.id, projectId);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// POST /api/ai/convert - Convert code between languages
router.post('/convert', validateAIRequest, async (req, res, next) => {
  try {
    const { code, fromLanguage, toLanguage, projectId } = req.body;
    if (!code || !fromLanguage || !toLanguage) {
      return res.status(400).json({ error: 'code, fromLanguage, toLanguage required' });
    }
    const result = await aiService.convertCode(code, fromLanguage, toLanguage, req.user.id, projectId);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// POST /api/ai/chat/stream - Streaming chat
router.post('/chat/stream', async (req, res, next) => {
  try {
    const { messages, projectId } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'Messages array required' });
    }

    // Prepend project context if available
    let contextMessages = messages;
    if (projectId) {
      const context = await aiService.getProjectContext(projectId);
      if (context.length > 0) {
        contextMessages = [...context.slice(-6), ...messages]; // Last 3 exchanges
      }
    }

    await aiService.chatStream(contextMessages, req.user.id, projectId, res);
  } catch (error) {
    if (!res.headersSent) next(error);
  }
});

// POST /api/ai/chat - Regular chat (non-streaming)
router.post('/chat', async (req, res, next) => {
  try {
    const { message, projectId, language } = req.body;
    if (!message) return res.status(400).json({ error: 'Message required' });

    const messages = [{ role: 'user', content: message }];
    if (projectId) {
      const context = await aiService.getProjectContext(projectId);
      messages.unshift(...context.slice(-6));
    }

    const result = await aiService.generateCode(message, language || 'javascript', req.user.id, projectId);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// GET /api/ai/usage - Get token usage stats
router.get('/usage', async (req, res, next) => {
  try {
    const result = await require('../config/database').query(
      `SELECT 
         DATE(created_at) as date,
         COUNT(*) as requests,
         SUM(tokens_used) as tokens,
         SUM(cost_usd) as cost
       FROM token_usage 
       WHERE user_id = $1 
       GROUP BY DATE(created_at) 
       ORDER BY date DESC 
       LIMIT 30`,
      [req.user.id]
    );

    const totalResult = await require('../config/database').query(
      'SELECT COALESCE(SUM(tokens_used), 0) as total_tokens, COALESCE(SUM(cost_usd), 0) as total_cost FROM token_usage WHERE user_id = $1',
      [req.user.id]
    );

    res.json({
      daily: result.rows,
      totals: totalResult.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
