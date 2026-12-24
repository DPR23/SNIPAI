process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'set-by-the-test-setup';
process.env.JWT_SECRET = 'test-secret';
process.env.GEMINI_API_KEY = 'test-key';

const { before, after, beforeEach, mock } = require('node:test');
const mongoose = require('mongoose');
const request = require('supertest');
const gemini = require('../src/services/gemini');
const createApp = require('../src/app');

const app = createApp();

// Tests never call the real Gemini. This stand-in turns text into numbers by
// checking for a few words, which is enough to test the ranking.
const TOPICS = ['date', 'sort', 'button'];
const fakeEmbed = async (text) => TOPICS.map((word) => (text.includes(word) ? 1 : 0.01));

// Starts a real, temporary MongoDB. Set TEST_MONGO_URI to use your own instead.
function setup() {
  let mongo;
  before(async () => {
    let uri = process.env.TEST_MONGO_URI;
    if (!uri) {
      const { MongoMemoryServer } = require('mongodb-memory-server-core');
      mongo = await MongoMemoryServer.create();
      uri = mongo.getUri();
    }
    await mongoose.connect(uri, { dbName: `snipai_test_${process.pid}` });
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  });
  beforeEach(async () => {
    mock.restoreAll();
    mock.method(gemini, 'embed', fakeEmbed);
    await Promise.all(Object.values(mongoose.models).map((model) => model.deleteMany({})));
  });
  after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    await mongo?.stop();
  });
}

let count = 0;
async function createUser() {
  count += 1;
  const details = { username: `user${count}`, email: `user${count}@example.com`, password: 'correct-horse' };
  const res = await request(app).post('/api/auth/register').send(details).expect(201);
  const as = (method, url) =>
    request(app)[method](url).set('Authorization', `Bearer ${res.body.token}`);
  return { ...details, token: res.body.token, as };
}

async function createSnippet(user, changes = {}) {
  const res = await user
    .as('post', '/api/snippets')
    .send({ title: 'Binary search', language: 'cpp', code: 'int x = 1;', tags: ['dsa'], ...changes })
    .expect(201);
  return res.body;
}

module.exports = { app, setup, createUser, createSnippet, fakeEmbed };
