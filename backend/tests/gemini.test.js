process.env.MONGO_URI ??= 'not-used-here';
process.env.JWT_SECRET ??= 'test-secret';
process.env.GEMINI_API_KEY = 'test-key';

const { test, describe, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const gemini = require('../src/services/gemini');

// A local server plays the part of Gemini, so the real client library is tested.
describe('the Gemini client', () => {
  let server;
  let replies;
  let requests;

  before(async () => {
    server = http.createServer((req, res) => {
      requests.push(req.url);
      const { status, body } = replies.shift();
      res.writeHead(status, { 'Content-Type': status === 200 ? 'text/event-stream' : 'application/json' });
      res.end(body);
    });
    await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
    process.env.GOOGLE_GEMINI_BASE_URL = `http://127.0.0.1:${server.address().port}`;
  });
  beforeEach(() => { requests = []; });
  after(() => server.close());

  const answer = (text) => ({
    status: 200,
    body: `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })}\r\n\r\n`,
  });
  const failure = (status, message) => ({ status, body: JSON.stringify({ error: { code: status, message } }) });

  async function ask() {
    let text = '';
    for await (const piece of gemini.streamAnswer({ action: 'explain', language: 'cpp', code: 'int x;' })) {
      text += piece;
    }
    return text;
  }

  test('asks through v1beta', async () => {
    replies = [answer('Hello')];
    assert.equal(await ask(), 'Hello');
    assert.match(requests[0], /^\/v1beta\/models\//);
  });

  test('tries again when Gemini is briefly busy', async () => {
    replies = [failure(503, 'overloaded'), answer('Hello')];
    assert.equal(await ask(), 'Hello');
    assert.equal(requests.length, 2);
  });

  test('says what went wrong', async () => {
    const cases = [
      [failure(400, 'API key not valid. Please pass a valid API key.'), /refused this server’s API key/],
      [failure(403, 'Permission denied'), /refused this server’s API key/],
      [failure(404, 'model not found'), /no model called/],
      [failure(400, 'Unknown name'), /Gemini error 400/],
    ];
    for (const [reply, expected] of cases) {
      replies = [reply];
      await assert.rejects(ask(), expected);
    }
  });
});
