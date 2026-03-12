const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const GitHubStrategy = require('passport-github2').Strategy;
const { query } = require('./database');
const { logger } = require('../utils/logger');

// ============================================================
// GOOGLE OAUTH
// ============================================================
passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: process.env.GOOGLE_CALLBACK_URL,
}, async (accessToken, refreshToken, profile, done) => {
  try {
    const email = profile.emails[0].value;
    const name = profile.displayName;
    const googleId = profile.id;
    const avatarUrl = profile.photos[0]?.value;

    // Check if user exists
    let result = await query('SELECT * FROM users WHERE google_id = $1 OR email = $2', [googleId, email]);
    
    if (result.rows.length > 0) {
      // Update google_id if user exists by email
      const user = result.rows[0];
      if (!user.google_id) {
        await query('UPDATE users SET google_id = $1, avatar_url = $2, updated_at = NOW() WHERE id = $3', 
          [googleId, avatarUrl, user.id]);
      }
      return done(null, user);
    }

    // Create new user
    const newUser = await query(
      `INSERT INTO users (name, email, google_id, avatar_url, is_verified) 
       VALUES ($1, $2, $3, $4, true) RETURNING *`,
      [name, email, googleId, avatarUrl]
    );
    return done(null, newUser.rows[0]);
  } catch (error) {
    logger.error('Google OAuth error:', error);
    return done(error, null);
  }
}));

// ============================================================
// GITHUB OAUTH
// ============================================================
passport.use(new GitHubStrategy({
  clientID: process.env.GITHUB_CLIENT_ID,
  clientSecret: process.env.GITHUB_CLIENT_SECRET,
  callbackURL: process.env.GITHUB_CALLBACK_URL,
  scope: ['user:email'],
}, async (accessToken, refreshToken, profile, done) => {
  try {
    const email = profile.emails?.[0]?.value || `${profile.username}@github.local`;
    const name = profile.displayName || profile.username;
    const githubId = String(profile.id);
    const avatarUrl = profile.photos[0]?.value;

    let result = await query('SELECT * FROM users WHERE github_id = $1 OR email = $2', [githubId, email]);
    
    if (result.rows.length > 0) {
      const user = result.rows[0];
      if (!user.github_id) {
        await query('UPDATE users SET github_id = $1, avatar_url = $2, updated_at = NOW() WHERE id = $3',
          [githubId, avatarUrl, user.id]);
      }
      return done(null, user);
    }

    const newUser = await query(
      `INSERT INTO users (name, email, github_id, avatar_url, is_verified)
       VALUES ($1, $2, $3, $4, true) RETURNING *`,
      [name, email, githubId, avatarUrl]
    );
    return done(null, newUser.rows[0]);
  } catch (error) {
    logger.error('GitHub OAuth error:', error);
    return done(error, null);
  }
}));

module.exports = passport;
