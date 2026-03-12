# 🤖 AI Coding Assistant Platform

A production-ready, full-stack AI coding assistant platform similar to Cursor, GitHub Copilot, and Replit Ghostwriter. Built with React, Node.js, PostgreSQL, and OpenAI.

---

## 🏗️ Architecture Overview

```
ai-coding-assistant/
├── frontend/               # React + Vite + TailwindCSS
│   └── src/
│       ├── pages/          # Login, Signup, Dashboard, Editor, Settings, Admin
│       ├── components/     # Reusable UI components
│       ├── services/       # API client (axios)
│       ├── store/          # Zustand state management
│       └── hooks/          # Custom React hooks
├── backend/                # Node.js + Express
│   └── src/
│       ├── routes/         # auth, projects, files, ai, admin, chats
│       ├── middleware/     # auth, rateLimiter, validators, errorHandler
│       ├── services/       # aiService.js (OpenAI integration)
│       ├── config/         # database.js, passport.js
│       └── utils/          # jwt.js, email.js, logger.js
└── database/               # PostgreSQL schema
    └── schema.sql
```

---

## ✨ Features

### Authentication
- ✅ Email/password signup & login
- ✅ Google OAuth
- ✅ GitHub OAuth
- ✅ JWT access tokens (15min) + refresh tokens (7 days)
- ✅ Token rotation on refresh
- ✅ Password reset via email
- ✅ Role-based access (user/admin)

### AI Coding Assistant
- ✅ Generate code from natural language prompts
- ✅ Explain code with detailed breakdowns
- ✅ Debug code and fix errors automatically
- ✅ Optimize code for performance
- ✅ Convert code between languages
- ✅ Interactive AI chat with project context memory
- ✅ Token usage tracking and cost monitoring

### Code Editor
- ✅ Monaco Editor (VS Code experience)
- ✅ Syntax highlighting for 20+ languages
- ✅ Intelligent autocompletion
- ✅ File explorer with multi-file support
- ✅ Version history (auto-saved on every edit)
- ✅ Ctrl+S to save

### Project Management
- ✅ Create/edit/delete projects
- ✅ Multi-language project templates
- ✅ File management within projects
- ✅ Project-scoped AI chat context

### Admin Panel
- ✅ User management (view, ban, delete)
- ✅ Platform usage statistics
- ✅ Daily token usage chart
- ✅ Per-user cost tracking

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- OpenAI API key

### 1. Clone & Setup

```bash
git clone <your-repo>
cd ai-coding-assistant
```

### 2. Database Setup

```bash
# Create database
psql -U postgres -c "CREATE DATABASE ai_coding_assistant;"

# Run schema
psql -U postgres -d ai_coding_assistant -f database/schema.sql
```

### 3. Backend Setup

```bash
cd backend
npm install

# Configure environment
cp .env.example .env
# Edit .env with your values (see Environment Variables section)

npm run dev
# Server runs on http://localhost:5501
```

### 4. Frontend Setup

```bash
cd frontend
npm install

# Create .env.local
echo "VITE_API_URL=http://localhost:5501/api" > .env.local

npm run dev
# App runs on http://localhost:3003
```

---

## 🔑 Environment Variables

### Backend (.env)

```env
# Server
NODE_ENV=development
PORT=5501
FRONTEND_URL=http://localhost:3003

# Database
DATABASE_URL=postgresql://postgres:password@localhost:5432/ai_coding_assistant

# JWT (generate strong random secrets)
JWT_SECRET=<generate-with: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))">
JWT_EXPIRES_IN=15m
JWT_REFRESH_SECRET=<another-random-secret>
JWT_REFRESH_EXPIRES_IN=7d

# OpenAI
OPENAI_API_KEY=sk-your-key-here
OPENAI_MODEL=gpt-4o-mini  # or gpt-4o for better quality

# Google OAuth (console.cloud.google.com)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=http://localhost:3003/api/auth/google/callback

# GitHub OAuth (github.com/settings/developers)
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GITHUB_CALLBACK_URL=http://localhost:3003/api/auth/github/callback

# Email (use Gmail App Password or SendGrid)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your@gmail.com
SMTP_PASS=your-app-password

# Security
BCRYPT_ROUNDS=12
```

### Frontend (.env.local)

```env
VITE_API_URL=http://localhost:5501/api
```

---

## 📦 Deployment

### Frontend → Vercel

1. Push to GitHub
2. Import project at vercel.com
3. Set build settings:
   - Framework: Vite
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. Add environment variables:
   - `VITE_API_URL=https://your-backend.railway.app/api`
5. Deploy

### Backend → Railway

1. Create new Railway project
2. Add PostgreSQL service
3. Connect your GitHub repo (backend folder)
4. Set environment variables (all from .env)
5. Set start command: `npm start`
6. Railway auto-deploys on push

### Backend → Render

1. Create new Web Service
2. Connect GitHub repo
3. Settings:
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Root Directory: `backend`
4. Add all environment variables
5. Add PostgreSQL database

### Database → Supabase (Free tier)

1. Create project at supabase.com
2. Go to SQL Editor
3. Run `database/schema.sql`
4. Copy connection string to DATABASE_URL

---

## 🔌 API Reference

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/signup | Register new user |
| POST | /api/auth/login | Login with email/password |
| POST | /api/auth/refresh | Refresh access token |
| POST | /api/auth/logout | Invalidate session |
| POST | /api/auth/forgot-password | Send reset email |
| POST | /api/auth/reset-password | Reset password |
| GET | /api/auth/me | Get current user |
| GET | /api/auth/google | Google OAuth |
| GET | /api/auth/github | GitHub OAuth |

### Projects
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/projects | List user projects |
| POST | /api/projects | Create project |
| GET | /api/projects/:id | Get project details |
| PUT | /api/projects/:id | Update project |
| DELETE | /api/projects/:id | Delete project |

### Files
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/projects/:id/files | List project files |
| POST | /api/projects/:id/files | Create file |
| GET | /api/projects/:id/files/:fid | Get file content |
| PUT | /api/projects/:id/files/:fid | Update file |
| DELETE | /api/projects/:id/files/:fid | Delete file |
| GET | /api/projects/:id/files/:fid/versions | File version history |

### AI
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/ai/generate | Generate code from prompt |
| POST | /api/ai/explain | Explain code |
| POST | /api/ai/debug | Debug and fix code |
| POST | /api/ai/optimize | Optimize code |
| POST | /api/ai/convert | Convert between languages |
| POST | /api/ai/chat | Chat with AI |
| POST | /api/ai/chat/stream | Streaming chat (SSE) |
| GET | /api/ai/usage | Get token usage stats |

### Admin (Admin role only)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/admin/users | List all users with stats |
| GET | /api/admin/stats | Platform statistics |
| GET | /api/admin/usage | AI usage report |
| PATCH | /api/admin/users/:id/toggle | Toggle user active status |
| DELETE | /api/admin/users/:id | Delete user |

---

## 🔒 Security Features

- **JWT** with short-lived access tokens (15min) and rotating refresh tokens
- **bcrypt** password hashing (configurable rounds)
- **Helmet** HTTP security headers
- **CORS** configured for specific origins only
- **Rate limiting** at multiple levels (global, auth, AI)
- **Input validation** with express-validator on all endpoints
- **SQL injection** prevention via parameterized queries
- **OAuth 2.0** for Google/GitHub (no password storage needed)

---

## 🗄️ Database Schema

```sql
users          - id, name, email, password_hash, role, google_id, github_id, avatar_url
projects       - id, user_id, name, description, language, status
files          - id, project_id, filename, filepath, content, language
file_versions  - id, file_id, content, version_number (auto-created on every save)
chats          - id, user_id, project_id, action, prompt, response, tokens
token_usage    - id, user_id, tokens_used, model, cost_usd
sessions       - id, user_id, refresh_token, expires_at
```

---

## 🧩 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, TailwindCSS, Framer Motion |
| Editor | Monaco Editor (@monaco-editor/react) |
| State | Zustand |
| Routing | React Router v6 |
| Backend | Node.js, Express.js |
| Database | PostgreSQL with pg driver |
| AI | OpenAI API (GPT-4o / GPT-4o-mini) |
| Auth | JWT, Passport.js, bcryptjs |
| Email | Nodemailer |
| Logging | Winston |
| Deployment | Vercel (frontend), Railway/Render (backend) |

---

## 🎨 Design System

The UI uses a dark-first design with:
- **Primary**: Electric blue (#3b82f6)
- **Accent**: Violet (#8b5cf6)
- **Background**: Near-black (#070c15)
- **Typography**: DM Sans (UI), JetBrains Mono (code), Space Grotesk (headings)
- Dark/Light mode toggle
- Glass morphism effects
- Smooth animations with Framer Motion

---

## 👤 Default Admin Account

Created by the seed script:
- Email: `admin@codeai.dev`
- Password: `Admin@123!`

⚠️ **Change this immediately in production!**

---

## 📝 License

MIT License - see LICENSE file for details.
