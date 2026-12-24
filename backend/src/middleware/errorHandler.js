const HttpError = require('../utils/HttpError');

function notFound(req, res, next) {
  next(new HttpError(404, 'Not found.'));
}

// Every error in the app ends up here, so every response has the same shape:
// { message, fields? }. Express 5 forwards rejected promises automatically,
// which is why the routes need no try/catch.
// eslint-disable-next-line no-unused-vars -- Express needs all four arguments
function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message, fields: err.fields });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'That snippet is too large.' });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'The request body is not valid JSON.' });
  }
  // MongoDB's "duplicate key" error. The unique index is what really stops two
  // sign-ups with the same email arriving at the same moment.
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0];
    const message = `That ${field || 'username or email'} is already taken.`;
    return res.status(409).json({ message, fields: field && { [field]: message } });
  }

  // Unknown errors may contain internal details, so log them and stay vague.
  console.error(err);
  return res.status(500).json({ message: 'Something went wrong on our side. Please try again.' });
}

module.exports = { notFound, errorHandler };
