const router = require('express').Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const schemas = require('../schemas');
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimits');
const HttpError = require('../utils/HttpError');

const SALT_ROUNDS = 10;
const UNUSED_HASH = bcrypt.hashSync('no account uses this', SALT_ROUNDS);

const createSession = (user) => ({
  token: jwt.sign({ id: user._id }, env.jwtSecret, { expiresIn: env.jwtExpiresIn }),
  user: user.toPublic(),
});

router.post('/register', authLimiter, validate(schemas.register), async (req, res) => {
  const { username, email, password } = req.valid.body;
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  // A repeated email or username is caught by the unique index and turned
  // into a 409 by the error handler.
  const user = await User.create({ username, email, passwordHash });
  res.status(201).json(createSession(user));
});

router.post('/login', authLimiter, validate(schemas.login), async (req, res) => {
  const { email, password } = req.valid.body;
  // New accounts store the email in lowercase; older ones kept it as typed.
  const user =
    (await User.findOne({ email }).select('+passwordHash')) ||
    (await User.findOne({ email: email.toLowerCase() }).select('+passwordHash'));

  // Compare even when there is no such user. Otherwise a faster reply would
  // reveal which emails have accounts.
  const matches = await bcrypt.compare(password, user?.passwordHash || UNUSED_HASH);
  if (!user || !matches) throw new HttpError(400, 'Wrong email or password.');

  res.json(createSession(user));
});

router.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) throw new HttpError(401, 'This account no longer exists.');
  res.json({ user: user.toPublic() });
});

module.exports = router;
