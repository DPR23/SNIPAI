const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const { generalLimiter } = require('./middleware/rateLimits');
const { notFound, errorHandler } = require('./middleware/errorHandler');

// Building the app separately from starting it lets the tests use it
// without opening a real port.
function createApp() {
  const app = express();

  // On Render, requests pass through a few proxies first. Trusting them gives
  // the rate limiter the visitor's address instead of a proxy's.
  if (process.env.RENDER) app.set('trust proxy', 3);

  app.use(helmet());
  app.use(cors({ origin: env.corsOrigins }));
  if (!env.isTest) app.use(morgan('tiny'));

  // Before the limiter, so uptime checks never use up anyone's allowance.
  app.get('/api/health', (req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
      status: dbReady ? 'ok' : 'degraded',
      commit: env.commit,
    });
  });

  app.use(generalLimiter);
  app.use(express.json({ limit: '512kb' }));

  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/snippets', require('./routes/snippets'));
  app.use('/api/shared', require('./routes/shared'));
  app.use('/api/ai', require('./routes/ai'));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = createApp;
