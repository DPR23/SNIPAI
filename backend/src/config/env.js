require('dotenv').config({ quiet: true });

// Fail at startup, not on the first login, if something essential is missing.
const missing = ['MONGO_URI', 'JWT_SECRET'].filter((name) => !process.env[name]);
if (missing.length > 0) {
  throw new Error(`Missing environment variables: ${missing.join(', ')}`);
}

const DEFAULT_ORIGINS = 'http://localhost:5173,https://snipai-ebon.vercel.app';

module.exports = {
  port: process.env.PORT || 5001,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-flash-latest',
  geminiEmbeddingModel: process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-2',
  corsOrigins: (process.env.CORS_ORIGINS || DEFAULT_ORIGINS)
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean),
  isTest: process.env.NODE_ENV === 'test',
  // Render sets this, so /api/health can report which commit is live.
  commit: (process.env.RENDER_GIT_COMMIT || 'local').slice(0, 7),
};
