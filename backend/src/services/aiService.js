// ============================================================
// AI Service - Provider Integration (OpenAI / Ollama)
// ============================================================

const OpenAI = require('openai');
const { query } = require('../config/database');
const { logger } = require('../utils/logger');

const AI_PROVIDER = (process.env.AI_PROVIDER || 'openai').toLowerCase();
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'qwen2.5-coder:7b';
const MODEL = AI_PROVIDER === 'ollama' ? OLLAMA_MODEL : OPENAI_MODEL;
const MAX_TOKENS = parseInt(process.env.OPENAI_MAX_TOKENS, 10) || 4096;
const OLLAMA_BASE_URL = (process.env.OLLAMA_BASE_URL || 'http://localhost:11434').replace(/\/+$/, '');

const openai =
  AI_PROVIDER === 'openai'
    ? new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
      })
    : null;

// ============================================================
// TOKEN TRACKING
// ============================================================

const trackUsage = async (userId, chatId, usage, action) => {
  try {
    const tokens = usage?.total_tokens || 0;
    // Ollama runs locally, so cost tracking remains zero by default.
    const costPer1K = AI_PROVIDER === 'ollama' ? 0 : MODEL.includes('gpt-4') ? 0.03 : 0.002;
    const cost = (tokens / 1000) * costPer1K;

    await query(
      `INSERT INTO token_usage (user_id, chat_id, tokens_used, model, action, cost_usd)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [userId, chatId, tokens, MODEL, action, cost]
    );
  } catch (err) {
    logger.error('Token tracking error:', err);
  }
};

// ============================================================
// SYSTEM PROMPTS
// ============================================================

const getSystemPrompt = (action, language = 'javascript') => {
  const base = `You are an expert AI coding assistant with deep knowledge of software engineering, algorithms, and best practices. 
You provide clean, production-ready, well-commented code. Always use proper error handling and follow the language's conventions.`;

  const prompts = {
    generate: `${base}
When generating code:
- Write complete, runnable code with proper imports
- Add clear inline comments explaining complex logic
- Follow ${language} best practices and conventions
- Include error handling where appropriate
- Format output as a code block with the language specified`,

    explain: `${base}
When explaining code:
- Provide a clear, structured explanation
- Break down what each part does
- Identify patterns, algorithms, and design choices
- Mention potential issues or improvements
- Be concise but thorough`,

    debug: `${base}
When debugging code:
- Identify all bugs, errors, and issues
- Explain WHY each issue is a problem
- Provide the corrected code with fixes highlighted
- Suggest how to prevent similar issues
- Format: First list issues found, then provide fixed code`,

    optimize: `${base}
When optimizing code:
- Analyze time and space complexity
- Identify performance bottlenecks
- Provide optimized version with explanations
- Show before/after comparison when useful
- Consider readability vs performance tradeoffs`,

    convert: `${base}
When converting code:
- Preserve all functionality and logic
- Use idiomatic patterns for the target language
- Adapt language-specific features appropriately
- Add comments noting significant translation differences`,

    chat: `${base}
You are a helpful coding assistant. Answer questions clearly and provide code examples when relevant. 
Be conversational but professional. If asked to write code, use proper code blocks.`,
  };

  return prompts[action] || prompts.chat;
};

const mapToOllamaMessages = (messages, systemPrompt) => {
  const mapped = [];
  if (systemPrompt) {
    mapped.push({ role: 'system', content: systemPrompt });
  }
  for (const msg of messages) {
    mapped.push({
      role: msg.role,
      content: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content),
    });
  }
  return mapped;
};

const callOllama = async (messages, systemPrompt, temperature = 0.3) => {
  const response = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      messages: mapToOllamaMessages(messages, systemPrompt),
      stream: false,
      options: {
        temperature,
        num_predict: MAX_TOKENS,
      },
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Ollama request failed (${response.status}): ${body}`);
  }

  const payload = await response.json();
  const usage = {
    prompt_tokens: payload.prompt_eval_count || 0,
    completion_tokens: payload.eval_count || 0,
    total_tokens: (payload.prompt_eval_count || 0) + (payload.eval_count || 0),
  };

  return {
    response: payload.message?.content || '',
    usage,
  };
};

const callProvider = async ({ messages, action, language, temperature }) => {
  const systemPrompt = getSystemPrompt(action, language);

  if (AI_PROVIDER === 'ollama') {
    return callOllama(messages, systemPrompt, temperature);
  }

  const completion = await openai.chat.completions.create({
    model: MODEL,
    messages,
    max_tokens: MAX_TOKENS,
    temperature,
    system: systemPrompt,
  });

  return {
    response: completion.choices[0].message.content,
    usage: completion.usage,
  };
};

// ============================================================
// CORE AI FUNCTIONS
// ============================================================

/**
 * Generate code from a prompt
 */
const generateCode = async (prompt, language = 'javascript', userId = null, projectId = null) => {
  const messages = [
    { role: 'user', content: `Generate ${language} code for: ${prompt}` }
  ];

  const completion = await callProvider({
    messages,
    action: 'generate',
    language,
    temperature: 0.3,
  });

  const response = completion.response;
  const chatRecord = await saveChat(userId, projectId, prompt, response, 'generate', language, completion.usage);
  if (userId) await trackUsage(userId, chatRecord?.id, completion.usage, 'generate');

  return { response, tokens: completion.usage };
};

/**
 * Explain code
 */
const explainCode = async (code, language = 'javascript', userId = null, projectId = null) => {
  const messages = [
    { role: 'user', content: `Explain this ${language} code:\n\`\`\`${language}\n${code}\n\`\`\`` }
  ];

  const completion = await callProvider({
    messages,
    action: 'explain',
    language,
    temperature: 0.3,
  });

  const response = completion.response;
  await saveChat(userId, projectId, `Explain: ${code.substring(0, 200)}`, response, 'explain', language, completion.usage);
  if (userId) await trackUsage(userId, null, completion.usage, 'explain');

  return { response, tokens: completion.usage };
};

/**
 * Debug code
 */
const debugCode = async (code, language = 'javascript', userId = null, projectId = null) => {
  const messages = [
    { role: 'user', content: `Debug this ${language} code and fix all issues:\n\`\`\`${language}\n${code}\n\`\`\`` }
  ];

  const completion = await callProvider({
    messages,
    action: 'debug',
    language,
    temperature: 0.2,
  });

  const response = completion.response;
  await saveChat(userId, projectId, `Debug: ${code.substring(0, 200)}`, response, 'debug', language, completion.usage);
  if (userId) await trackUsage(userId, null, completion.usage, 'debug');

  return { response, tokens: completion.usage };
};

/**
 * Optimize code
 */
const optimizeCode = async (code, language = 'javascript', userId = null, projectId = null) => {
  const messages = [
    { role: 'user', content: `Optimize this ${language} code for better performance:\n\`\`\`${language}\n${code}\n\`\`\`` }
  ];

  const completion = await callProvider({
    messages,
    action: 'optimize',
    language,
    temperature: 0.2,
  });

  const response = completion.response;
  await saveChat(userId, projectId, `Optimize: ${code.substring(0, 200)}`, response, 'optimize', language, completion.usage);
  if (userId) await trackUsage(userId, null, completion.usage, 'optimize');

  return { response, tokens: completion.usage };
};

/**
 * Convert code between languages
 */
const convertCode = async (code, fromLanguage, toLanguage, userId = null, projectId = null) => {
  const messages = [
    { role: 'user', content: `Convert this ${fromLanguage} code to ${toLanguage}:\n\`\`\`${fromLanguage}\n${code}\n\`\`\`` }
  ];

  const completion = await callProvider({
    messages,
    action: 'convert',
    language: toLanguage,
    temperature: 0.2,
  });

  const response = completion.response;
  await saveChat(userId, projectId, `Convert ${fromLanguage} to ${toLanguage}: ${code.substring(0, 100)}`, response, 'generate', toLanguage, completion.usage);
  if (userId) await trackUsage(userId, null, completion.usage, 'generate');

  return { response, tokens: completion.usage };
};

/**
 * Chat with AI (streaming)
 */
const chatStream = async (messages, userId = null, projectId = null, res) => {
  let fullResponse = '';
  let totalTokens = 0;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  if (AI_PROVIDER === 'ollama') {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        messages: mapToOllamaMessages(messages, getSystemPrompt('chat')),
        stream: true,
        options: {
          temperature: 0.7,
          num_predict: MAX_TOKENS,
        },
      }),
    });

    if (!response.ok || !response.body) {
      const body = await response.text();
      throw new Error(`Ollama stream failed (${response.status}): ${body}`);
    }

    const decoder = new TextDecoder();
    let buffer = '';

    for await (const chunk of response.body) {
      buffer += decoder.decode(chunk, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        let parsed;
        try {
          parsed = JSON.parse(trimmed);
        } catch (err) {
          logger.warn('Skipping invalid Ollama stream chunk');
          continue;
        }

        const content = parsed.message?.content || '';
        if (content) {
          fullResponse += content;
          res.write(`data: ${JSON.stringify({ content, done: false })}\n\n`);
        }

        if (parsed.done) {
          totalTokens = (parsed.prompt_eval_count || 0) + (parsed.eval_count || 0);
        }
      }
    }
  } else {
    const stream = await openai.chat.completions.create({
      model: MODEL,
      messages,
      max_tokens: MAX_TOKENS,
      temperature: 0.7,
      stream: true,
      system: getSystemPrompt('chat'),
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content || '';
      if (content) {
        fullResponse += content;
        res.write(`data: ${JSON.stringify({ content, done: false })}\n\n`);
      }
      if (chunk.usage) totalTokens = chunk.usage.total_tokens;
    }
  }

  res.write(`data: ${JSON.stringify({ done: true, totalTokens })}\n\n`);
  res.end();

  // Save chat after streaming completes
  const lastUserMsg = messages.filter(m => m.role === 'user').pop()?.content || '';
  await saveChat(userId, projectId, lastUserMsg, fullResponse, 'chat', null, { total_tokens: totalTokens });
  if (userId) await trackUsage(userId, null, { total_tokens: totalTokens }, 'chat');
};

// ============================================================
// CHAT PERSISTENCE
// ============================================================

const saveChat = async (userId, projectId, prompt, response, action, language, usage) => {
  if (!userId) return null;
  try {
    const result = await query(
      `INSERT INTO chats (user_id, project_id, action, prompt, response, language, prompt_tokens, completion_tokens, total_tokens)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      [
        userId, projectId, action, prompt, response, language,
        usage?.prompt_tokens || 0,
        usage?.completion_tokens || 0,
        usage?.total_tokens || 0,
      ]
    );
    return result.rows[0];
  } catch (err) {
    logger.error('Save chat error:', err);
    return null;
  }
};

/**
 * Get chat history for a project (context memory)
 */
const getProjectContext = async (projectId, limit = 10) => {
  const result = await query(
    `SELECT prompt, response FROM chats 
     WHERE project_id = $1 
     ORDER BY created_at DESC 
     LIMIT $2`,
    [projectId, limit]
  );
  
  // Convert to OpenAI message format
  return result.rows.reverse().flatMap(chat => [
    { role: 'user', content: chat.prompt },
    { role: 'assistant', content: chat.response },
  ]);
};

module.exports = {
  generateCode,
  explainCode,
  debugCode,
  optimizeCode,
  convertCode,
  chatStream,
  getProjectContext,
  saveChat,
};
