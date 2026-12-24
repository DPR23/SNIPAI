const router = require('express').Router();
const schemas = require('../schemas');
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/auth');
const { aiLimiter } = require('../middleware/rateLimits');
const gemini = require('../services/gemini');

// Sends the answer as server-sent events, so the user reads it while the AI is
// still writing. Each event is one line of JSON: { text }, { error } or { done }.
router.post('/stream', requireAuth, validate(schemas.askAi), aiLimiter, async (req, res) => {
  // If the user leaves the page, stop asking Gemini for text nobody will read.
  const controller = new AbortController();
  res.on('close', () => controller.abort());

  const answer = gemini.streamAnswer({ ...req.valid.body, signal: controller.signal });
  // Wait for the first piece before sending headers. Until then, a failure can
  // still go out as a normal error with the right status code.
  let piece = await answer.next();
  if (res.closed) return;

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'X-Accel-Buffering': 'no',
  });
  const send = (event) => res.write(`data: ${JSON.stringify(event)}\n\n`);

  try {
    while (!piece.done) {
      send({ text: piece.value });
      piece = await answer.next();
    }
    send({ done: true });
  } catch (err) {
    send({ error: err.message });
  }
  res.end();
});

module.exports = router;
