const { test, describe, mock } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { app, setup, createUser, createSnippet } = require('./helpers');
const gemini = require('../src/services/gemini');
const HttpError = require('../src/utils/HttpError');

describe('snippets', () => {
  setup();

  test('create, read, update and delete', async () => {
    const user = await createUser();
    const { _id } = await createSnippet(user, { tags: ['DSA', 'dsa'] });
    const url = `/api/snippets/${_id}`;

    assert.deepEqual((await user.as('get', url).expect(200)).body.tags, ['dsa']);
    const updated = await user.as('patch', url).send({ title: 'New title' }).expect(200);
    assert.equal(updated.body.title, 'New title');
    assert.equal(updated.body.code, 'int x = 1;');
    await user.as('delete', url).expect(204);
    await user.as('get', url).expect(404);
  });

  test('nobody can read, change, share or delete someone else’s snippet', async () => {
    const [owner, stranger] = [await createUser(), await createUser()];
    const { _id } = await createSnippet(owner);
    const url = `/api/snippets/${_id}`;

    await stranger.as('get', url).expect(404);
    await stranger.as('patch', url).send({ title: 'Mine now' }).expect(404);
    await stranger.as('post', `${url}/share`).expect(404);
    await stranger.as('delete', url).expect(404);
    assert.equal((await stranger.as('get', '/api/snippets')).body.total, 0);
    await owner.as('get', url).expect(200);
  });

  test('bad input gets a clear error instead of a crash', async () => {
    const user = await createUser();
    await user.as('get', '/api/snippets/abc').expect(400);
    await user.as('post', '/api/snippets').send({ title: 'x' }).expect(400);
    await user.as('post', '/api/snippets')
      .send({ title: 'x', language: 'cpp', code: 'x'.repeat(100_001) }).expect(400);
    await user.as('post', '/api/snippets')
      .send({ title: 'x', language: 'cpp', code: 'x'.repeat(600_000) }).expect(413);
  });

  test('changing the code drops the old explanation', async () => {
    const user = await createUser();
    const { _id } = await createSnippet(user, { aiExplanation: 'Declares x.' });
    const url = `/api/snippets/${_id}`;

    const renamed = await user.as('patch', url).send({ title: 'Renamed' });
    assert.equal(renamed.body.aiExplanation, 'Declares x.');
    const edited = await user.as('patch', url).send({ code: 'int y = 2;' });
    assert.equal(edited.body.aiExplanation, '');
  });

  test('lists are split into pages, and favourites do not reorder them', async () => {
    const user = await createUser();
    const first = await createSnippet(user, { title: 'one' });
    await createSnippet(user, { title: 'two' });
    await createSnippet(user, { title: 'three' });
    await user.as('patch', `/api/snippets/${first._id}`).send({ isFavorite: true }).expect(200);

    const page1 = (await user.as('get', '/api/snippets?limit=2')).body;
    const page2 = (await user.as('get', '/api/snippets?limit=2&page=2')).body;
    assert.deepEqual(page1.items.map((s) => s.title), ['three', 'two']);
    assert.deepEqual(page2.items.map((s) => s.title), ['one']);
    assert.equal(page1.totalPages, 2);

    const favorites = (await user.as('get', '/api/snippets?favorite=true')).body;
    assert.deepEqual(favorites.items.map((s) => s.title), ['one']);
  });

  test('search looks in titles, tags and code, and treats symbols as plain text', async () => {
    const user = await createUser();
    await createSnippet(user, { title: 'Loop', code: 'for (;;) {}', tags: ['basics'] });
    await createSnippet(user, { title: 'Other', tags: [] });
    const search = async (q) =>
      (await user.as('get', `/api/snippets?q=${encodeURIComponent(q)}`).expect(200)).body.total;

    assert.equal(await search('LOOP'), 1);
    assert.equal(await search('basic'), 1);
    assert.equal(await search('(;;)'), 1);
    assert.equal(await search('.*'), 0);
  });

  test('smart search puts the closest meaning first', async () => {
    const user = await createUser();
    await createSnippet(user, { title: 'A round button', language: 'css' });
    await createSnippet(user, { title: 'Order by date, sort ascending' });
    const res = await user.as('get', '/api/snippets?mode=smart&q=sort+by+date').expect(200);
    assert.equal(res.body.mode, 'smart');
    assert.equal(res.body.items[0].title, 'Order by date, sort ascending');
  });

  test('smart search falls back to normal search when the AI is down', async () => {
    const user = await createUser();
    await createSnippet(user, { title: 'Quick sort' });
    mock.method(gemini, 'embed', async () => { throw new HttpError(503, 'down'); });
    const res = await user.as('get', '/api/snippets?mode=smart&q=quick').expect(200);
    assert.equal(res.body.mode, 'keyword');
    assert.equal(res.body.total, 1);
    assert.ok(res.body.notice);
  });

  test('a shared link is public until sharing is turned off', async () => {
    const user = await createUser();
    const { _id } = await createSnippet(user);
    const { shareId } = (await user.as('post', `/api/snippets/${_id}/share`).expect(200)).body;

    const shared = await request(app).get(`/api/shared/${shareId}`).expect(200);
    assert.equal(shared.body.author, user.username);
    assert.equal(JSON.stringify(shared.body).includes(user.email), false);

    await user.as('delete', `/api/snippets/${_id}/share`).expect(204);
    await request(app).get(`/api/shared/${shareId}`).expect(404);
  });
});
