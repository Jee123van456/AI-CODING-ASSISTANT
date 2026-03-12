-- ============================================================
-- AI Coding Assistant Platform - PostgreSQL Schema
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- ENUMS
-- ============================================================

CREATE TYPE user_role AS ENUM ('user', 'admin');
CREATE TYPE project_status AS ENUM ('active', 'archived', 'deleted');
CREATE TYPE ai_action AS ENUM ('generate', 'explain', 'debug', 'optimize', 'convert', 'chat');

-- ============================================================
-- USERS TABLE
-- ============================================================

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255),
  role user_role DEFAULT 'user',
  avatar_url TEXT,
  github_id VARCHAR(100) UNIQUE,
  google_id VARCHAR(100) UNIQUE,
  is_verified BOOLEAN DEFAULT FALSE,
  is_active BOOLEAN DEFAULT TRUE,
  last_login TIMESTAMPTZ,
  reset_token VARCHAR(255),
  reset_token_expires TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_github_id ON users(github_id);
CREATE INDEX idx_users_google_id ON users(google_id);

-- ============================================================
-- PROJECTS TABLE
-- ============================================================

CREATE TABLE projects (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  language VARCHAR(50) DEFAULT 'javascript',
  status project_status DEFAULT 'active',
  is_public BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_projects_user_id ON projects(user_id);
CREATE INDEX idx_projects_status ON projects(status);

-- ============================================================
-- FILES TABLE
-- ============================================================

CREATE TABLE files (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  filename VARCHAR(255) NOT NULL,
  filepath TEXT NOT NULL DEFAULT '/',
  content TEXT DEFAULT '',
  language VARCHAR(50),
  size_bytes INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(project_id, filepath, filename)
);

CREATE INDEX idx_files_project_id ON files(project_id);

-- ============================================================
-- FILE VERSIONS TABLE (Version History)
-- ============================================================

CREATE TABLE file_versions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  file_id UUID NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  version_number INTEGER NOT NULL,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_file_versions_file_id ON file_versions(file_id);

-- ============================================================
-- CHATS TABLE
-- ============================================================

CREATE TABLE chats (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
  action ai_action DEFAULT 'chat',
  prompt TEXT NOT NULL,
  response TEXT,
  language VARCHAR(50),
  model VARCHAR(100) DEFAULT 'gpt-4o-mini',
  prompt_tokens INTEGER DEFAULT 0,
  completion_tokens INTEGER DEFAULT 0,
  total_tokens INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_chats_user_id ON chats(user_id);
CREATE INDEX idx_chats_project_id ON chats(project_id);
CREATE INDEX idx_chats_created_at ON chats(created_at DESC);

-- ============================================================
-- TOKEN USAGE TABLE
-- ============================================================

CREATE TABLE token_usage (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  chat_id UUID REFERENCES chats(id) ON DELETE SET NULL,
  tokens_used INTEGER NOT NULL DEFAULT 0,
  model VARCHAR(100),
  action ai_action,
  cost_usd DECIMAL(10, 6) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_token_usage_user_id ON token_usage(user_id);
CREATE INDEX idx_token_usage_created_at ON token_usage(created_at DESC);

-- ============================================================
-- SESSIONS TABLE (for refresh tokens)
-- ============================================================

CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_token VARCHAR(512) UNIQUE NOT NULL,
  ip_address INET,
  user_agent TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_sessions_user_id ON sessions(user_id);
CREATE INDEX idx_sessions_refresh_token ON sessions(refresh_token);

-- ============================================================
-- RATE LIMITS TABLE
-- ============================================================

CREATE TABLE rate_limits (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint VARCHAR(255),
  request_count INTEGER DEFAULT 1,
  window_start TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, endpoint, window_start)
);

-- ============================================================
-- TRIGGERS - Auto-update updated_at
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_projects_updated_at BEFORE UPDATE ON projects FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_files_updated_at BEFORE UPDATE ON files FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- VIEWS
-- ============================================================

-- Admin: User stats view
CREATE VIEW user_stats AS
SELECT
  u.id,
  u.name,
  u.email,
  u.role,
  u.created_at,
  u.last_login,
  COUNT(DISTINCT p.id) AS project_count,
  COUNT(DISTINCT c.id) AS chat_count,
  COALESCE(SUM(tu.tokens_used), 0) AS total_tokens_used,
  COALESCE(SUM(tu.cost_usd), 0) AS total_cost_usd
FROM users u
LEFT JOIN projects p ON p.user_id = u.id AND p.status != 'deleted'
LEFT JOIN chats c ON c.user_id = u.id
LEFT JOIN token_usage tu ON tu.user_id = u.id
GROUP BY u.id, u.name, u.email, u.role, u.created_at, u.last_login;

-- Daily usage view
CREATE VIEW daily_usage AS
SELECT
  DATE(created_at) AS date,
  COUNT(DISTINCT user_id) AS active_users,
  COUNT(*) AS total_requests,
  SUM(tokens_used) AS total_tokens,
  SUM(cost_usd) AS total_cost
FROM token_usage
GROUP BY DATE(created_at)
ORDER BY date DESC;

-- ============================================================
-- SEED DATA
-- ============================================================

-- Default admin user (password: Admin@123!)
INSERT INTO users (name, email, password_hash, role, is_verified) VALUES
('Admin', 'admin@codeai.dev', '$2b$12$LQv3c1yqBwHHQYH/OJmqL.7wGMmFSe8z1wQBONT5EGN0KnN2T2Yhy', 'admin', TRUE);
