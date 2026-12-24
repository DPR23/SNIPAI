const router = require('express').Router();
const Snippet = require('../models/Snippet');
const HttpError = require('../utils/HttpError');

// Public: anyone with the link can read the snippet, without an account.
router.get('/:shareId', async (req, res) => {
  const snippet = await Snippet.findOne({ shareId: String(req.params.shareId) })
    .populate('userId', 'username')
    .lean();
  if (!snippet) throw new HttpError(404, 'This link does not exist or is no longer shared.');

  res.json({
    title: snippet.title,
    language: snippet.language,
    code: snippet.code,
    tags: snippet.tags,
    aiExplanation: snippet.aiExplanation,
    author: snippet.userId?.username || 'Someone',
    updatedAt: snippet.updatedAt,
  });
});

module.exports = router;
