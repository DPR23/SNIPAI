const router = require('express').Router();
const crypto = require('crypto');
const Snippet = require('../models/Snippet');
const schemas = require('../schemas');
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/auth');
const { aiLimiter } = require('../middleware/rateLimits');
const { smartSearch, addEmbeddingInBackground } = require('../services/smartSearch');
const HttpError = require('../utils/HttpError');

router.use(requireAuth);
const checkId = validate(schemas.idParam, 'params');

// Every lookup includes the user, so nobody can open another person's snippet
// by guessing its id. A 404 also avoids confirming that it exists.
const ownedBy = (req) => ({ _id: req.valid.params.id, userId: req.userId });

async function findOwned(req) {
  const snippet = await Snippet.findOne(ownedBy(req));
  if (!snippet) throw new HttpError(404, 'Snippet not found.');
  return snippet;
}

// Cards only need the first few lines, so don't send whole files.
const toCard = (s) => ({
  _id: s._id,
  title: s.title,
  language: s.language,
  tags: s.tags,
  isFavorite: Boolean(s.isFavorite),
  isShared: Boolean(s.shareId),
  updatedAt: s.updatedAt,
  preview: s.code.split('\n').slice(0, 5).join('\n').slice(0, 400),
});

const toFull = (s) => ({
  _id: s._id,
  title: s.title,
  language: s.language,
  code: s.code,
  tags: s.tags,
  aiExplanation: s.aiExplanation,
  isFavorite: Boolean(s.isFavorite),
  shareId: s.shareId || null,
  createdAt: s.createdAt,
  updatedAt: s.updatedAt,
});

// Makes characters such as ( and * match themselves instead of acting as a pattern.
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Only smart searches use the AI, so only they count towards the AI limit.
const limitSmartSearch = (req, res, next) => {
  const { q, mode } = req.valid.query;
  return mode === 'smart' && q ? aiLimiter(req, res, next) : next();
};

router.get('/', validate(schemas.listSnippets, 'query'), limitSmartSearch, async (req, res) => {
  const { q, mode, language, favorite, page, limit } = req.valid.query;
  const filter = { userId: req.userId };
  if (language) filter.language = language;
  if (favorite) filter.isFavorite = true;

  let notice;
  if (q && mode === 'smart') {
    try {
      const found = await smartSearch(filter, q, limit);
      return res.json({
        items: found.map(toCard), total: found.length, page: 1, totalPages: 1, mode: 'smart',
      });
    } catch (err) {
      if (!(err instanceof HttpError)) throw err;
      // Smart search is an extra. If the AI is down, normal search still works.
      notice = 'Smart search is not available right now, so these are normal search results.';
    }
  }

  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ title: pattern }, { tags: pattern }, { code: pattern }];
  }
  const [items, total] = await Promise.all([
    Snippet.find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Snippet.countDocuments(filter),
  ]);
  return res.json({
    items: items.map(toCard),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    mode: 'keyword',
    notice,
  });
});

router.post('/', validate(schemas.createSnippet), async (req, res) => {
  const snippet = await Snippet.create({ ...req.valid.body, userId: req.userId });
  addEmbeddingInBackground(snippet);
  res.status(201).json(toFull(snippet));
});

router.get('/:id', checkId, async (req, res) => {
  res.json(toFull(await findOwned(req)));
});

router.patch('/:id', checkId, validate(schemas.updateSnippet), async (req, res) => {
  const snippet = await findOwned(req);
  const changes = req.valid.body;

  const codeChanged = changes.code !== undefined && changes.code !== snippet.code;
  const explanationChanged =
    changes.aiExplanation !== undefined && changes.aiExplanation !== snippet.aiExplanation;
  snippet.set(changes);
  // An explanation of code that has since changed would be wrong, so drop it.
  if (codeChanged && !explanationChanged) snippet.aiExplanation = '';

  const meaningChanged = ['title', 'code', 'language', 'tags'].some((f) => snippet.isModified(f));
  if (meaningChanged) snippet.set('embedding', undefined);

  // Marking a favourite isn't an edit, so it shouldn't move the snippet to the top.
  await snippet.save({ timestamps: meaningChanged || explanationChanged });
  if (meaningChanged) addEmbeddingInBackground(snippet);
  res.json(toFull(snippet));
});

router.delete('/:id', checkId, async (req, res) => {
  const { deletedCount } = await Snippet.deleteOne(ownedBy(req));
  if (deletedCount === 0) throw new HttpError(404, 'Snippet not found.');
  res.status(204).end();
});

// Sharing creates a random link. The snippet's own id is never made public.
router.post('/:id/share', checkId, async (req, res) => {
  const snippet = await findOwned(req);
  if (!snippet.shareId) {
    snippet.shareId = crypto.randomBytes(12).toString('base64url');
    await snippet.save({ timestamps: false });
  }
  res.json({ shareId: snippet.shareId });
});

router.delete('/:id/share', checkId, async (req, res) => {
  const snippet = await findOwned(req);
  snippet.shareId = undefined;
  await snippet.save({ timestamps: false });
  res.status(204).end();
});

module.exports = router;
