const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { app, setup, createUser } = require('./helpers');
const User = require('../src/models/User');
const bcrypt = require('bcrypt');

describe('auth', () => {
  setup();

  test('a new user is signed in straight away and can load their account', async () => {
    const user = await createUser();
    const res = await user.as('get', '/api/auth/me').expect(200);
    assert.equal(res.body.user.username, user.username);
    assert.equal(JSON.stringify(res.body).includes('passwordHash'), false);
  });

  test('sign-up refuses a bad email and a short password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'someone', email: 'notanemail', password: '1' })
      .expect(400);
    assert.deepEqual(Object.keys(res.body.fields).sort(), ['email', 'password']);
  });

  test('sign-up says which detail is already taken, ignoring email case', async () => {
    const user = await createUser();
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'different', email: user.email.toUpperCase(), password: 'correct-horse' })
      .expect(409);
    assert.ok(res.body.fields.email);
  });

  test('login works with the right password only', async () => {
    const { email, password } = await createUser();
    await request(app).post('/api/auth/login').send({ email, password }).expect(200);
    await request(app).post('/api/auth/login').send({ email, password: 'wrong' }).expect(400);
  });

  test('accounts from before the email rules can still sign in', async () => {
    const passwordHash = await bcrypt.hash('abc', 4);
    await User.create({ username: 'old', email: 'Old@Example.com', passwordHash });
    await request(app).post('/api/auth/login').send({ email: 'Old@Example.com', password: 'abc' }).expect(200);
  });

  test('login refuses a database query in place of an email', async () => {
    const { password } = await createUser();
    await request(app).post('/api/auth/login').send({ email: { $ne: null }, password }).expect(400);
  });

  test('expired, unsigned and missing tokens are refused', async () => {
    const expired = jwt.sign({ id: '64b000000000000000000001' }, 'test-secret', { expiresIn: -1 });
    const unsigned = jwt.sign({ id: '64b000000000000000000001' }, '', { algorithm: 'none' });
    for (const token of [expired, unsigned]) {
      await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`).expect(401);
    }
    await request(app).get('/api/auth/me').expect(401);
  });
});
