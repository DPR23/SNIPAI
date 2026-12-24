const jwt = require('jsonwebtoken');
const env = require('../config/env');
const HttpError = require('../utils/HttpError');

function requireAuth(req, res, next) {
  const [scheme, token] = (req.get('Authorization') || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Please sign in.');

  try {
    // Naming the algorithm stops a token from choosing its own.
    req.userId = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] }).id;
  } catch {
    throw new HttpError(401, 'Your session has expired. Please sign in again.');
  }
  next();
}

module.exports = requireAuth;
