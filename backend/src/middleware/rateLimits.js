const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const env = require('../config/env');

const minutes = (n) => n * 60 * 1000;

// All Render traffic arrives through Cloudflare, which writes the visitor's real
// address in this header. Anywhere else a visitor could fake it, so ignore it.
const visitorAddress = (req) =>
  ipKeyGenerator((process.env.RENDER && req.get('CF-Connecting-IP')) || req.ip);

// Counts are kept in this server's memory, which is right for one server.
// With several, they would need a shared store such as Redis.
const limiter = (options) =>
  rateLimit({
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: visitorAddress,
    handler: (req, res) => res.status(429).json({ message: options.text }),
    ...options.config,
  });

const generalLimiter = limiter({
  text: 'Too many requests. Please slow down for a minute.',
  config: { windowMs: minutes(1), limit: 200, skip: () => env.isTest },
});

// Only failed attempts count, so this slows password guessing, not normal use.
const authLimiter = limiter({
  text: 'Too many attempts. Please try again in 15 minutes.',
  config: { windowMs: minutes(15), limit: 20, skipSuccessfulRequests: true },
});

// Counted per account, because every call uses the shared Gemini quota.
const aiLimiter = limiter({
  text: 'You have reached the AI limit for now. Please try again in a few minutes.',
  config: { windowMs: minutes(10), limit: 20, keyGenerator: (req) => req.userId },
});

module.exports = { generalLimiter, authLimiter, aiLimiter };
