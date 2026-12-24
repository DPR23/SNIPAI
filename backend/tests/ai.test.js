const { test, describe, mock } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { app, setup, createUser } = require('./helpers');
const gemini = require('../src/services/gemini');
const HttpError = require('../src/utils/HttpError');

const question = { action: 'explain', language: 'cpp', code: 'int x;' };
const eventsIn = (res) =>
  res.text.trim().split('\n\n').map((line) => JSON.parse(line.replace('data: ', '')));

describe('ai', () => {
  setup();

  test('the answer arrives in pieces', async () => {
    const user = await createUser();
    mock.method(gemini, 'streamAnswer', async function* answer() { yield 'Hello '; yield 'world'; });
    const res = await user.as('post', '/api/ai/stream').send(question).expect(200);
    assert.deepEqual(eventsIn(res), [{ text: 'Hello ' }, { text: 'world' }, { done: true }]);
  });

  test('a failure before the answer starts is a normal error', async () => {
    const user = await createUser();
    // eslint-disable-next-line require-yield
    mock.method(gemini, 'streamAnswer', async function* answer() { throw new HttpError(429, 'Busy'); });
    const res = await user.as('post', '/api/ai/stream').send(question).expect(429);
    assert.equal(res.body.message, 'Busy');
  });

  test('a failure halfway through is reported inside the stream', async () => {
    const user = await createUser();
    mock.method(gemini, 'streamAnswer', async function* answer() {
      yield 'Hel';
      throw new HttpError(503, 'Lost it');
    });
    const res = await user.as('post', '/api/ai/stream').send(question).expect(200);
    assert.deepEqual(eventsIn(res), [{ text: 'Hel' }, { error: 'Lost it' }]);
  });

  test('it needs a signed-in user, and each user has a limit', async () => {
    await request(app).post('/api/ai/stream').send(question).expect(401);

    const [heavy, light] = [await createUser(), await createUser()];
    mock.method(gemini, 'streamAnswer', async function* answer() { yield 'ok'; });
    for (let i = 0; i < 20; i += 1) {
      await heavy.as('post', '/api/ai/stream').send(question).expect(200);
    }
    await heavy.as('post', '/api/ai/stream').send(question).expect(429);
    await light.as('post', '/api/ai/stream').send(question).expect(200);
  });
});
