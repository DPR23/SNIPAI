const Snippet = require('../models/Snippet');
const gemini = require('./gemini');

const MAX_SNIPPETS = 500;
const MAX_NEW_PER_SEARCH = 25;
const MAX_CODE_CHARS = 6000;

// The "title | text" and "task | query" wording is the format Gemini's
// embedding model expects for documents and searches.
const describe = (s) =>
  `title: ${s.title} | text: ${s.language} code, tags: ${s.tags.join(', ') || 'none'}\n` +
  s.code.slice(0, MAX_CODE_CHARS);

function cosineSimilarity(a, b) {
  let dot = 0;
  let lengthA = 0;
  let lengthB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    lengthA += a[i] ** 2;
    lengthB += b[i] ** 2;
  }
  return dot / (Math.sqrt(lengthA) * Math.sqrt(lengthB) || 1);
}

async function addEmbedding(snippet) {
  const embedding = await gemini.embed(describe(snippet));
  // Matching updatedAt means that if the snippet was edited while we waited,
  // we don't save numbers that describe the old code.
  await Snippet.updateOne(
    { _id: snippet._id, updatedAt: snippet.updatedAt },
    { $set: { embedding } },
    { timestamps: false },
  );
  return embedding;
}

// Runs after a save without making the user wait. If it fails, the next smart
// search fills the gap, so the error only needs logging.
function addEmbeddingInBackground(snippet) {
  if (!gemini.isConfigured()) return;
  addEmbedding(snippet).catch((err) => console.error('Embedding failed:', err.message));
}

// Compares the search with every snippet the user has. That is fast enough for
// hundreds of snippets. For many thousands, MongoDB Atlas Vector Search could
// do the same comparison inside the database.
async function smartSearch(filter, query, limit) {
  const snippets = await Snippet.find(filter)
    .select('+embedding')
    .sort({ updatedAt: -1 })
    .limit(MAX_SNIPPETS)
    .lean();
  if (snippets.length === 0) return [];

  const missing = snippets.filter((s) => !s.embedding?.length).slice(0, MAX_NEW_PER_SEARCH);
  const [queryEmbedding] = await Promise.all([
    gemini.embed(`task: search result | query: ${query}`),
    ...missing.map(async (s) => {
      s.embedding = await addEmbedding(s).catch(() => undefined);
    }),
  ]);

  return snippets
    .filter((s) => s.embedding?.length === queryEmbedding.length)
    .map((s) => ({ snippet: s, score: cosineSimilarity(queryEmbedding, s.embedding) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ snippet }) => snippet);
}

module.exports = { smartSearch, addEmbeddingInBackground, cosineSimilarity };
