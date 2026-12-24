const { GoogleGenAI } = require('@google/genai');
const env = require('../config/env');
const HttpError = require('../utils/HttpError');

const EMBEDDING_SIZE = 768;

const INSTRUCTIONS = {
  explain:
    'You are a patient programming tutor. Explain the code in clear, simple Markdown: ' +
    'first one sentence on what it does, then how it works step by step, then time and space ' +
    'complexity if it applies, then edge cases worth knowing. Be concise.',
  review:
    'You are a senior engineer reviewing code. In Markdown, list real bugs first, then security ' +
    'problems, then improvements, most important first. Show a corrected version of the code if it ' +
    'needs one. If the code is already good, say so briefly instead of inventing problems.',
};

let client;
function getClient() {
  if (!env.geminiApiKey) throw new HttpError(503, 'AI features are not set up on this server.');
  client ??= new GoogleGenAI({ apiKey: env.geminiApiKey });
  return client;
}

// Turns Gemini's errors into ones a user can act on.
function toHttpError(err) {
  if (err instanceof HttpError) return err;
  console.error('Gemini error:', err.status, err.message);
  if (err.status === 429) {
    return new HttpError(429, 'The AI has reached its usage limit. Please try again in a minute.');
  }
  return new HttpError(503, 'The AI is not available right now. Please try again shortly.');
}

// Yields the answer piece by piece as Gemini writes it.
async function* streamAnswer({ action, code, language, signal }) {
  try {
    const stream = await getClient().models.generateContentStream({
      model: env.geminiModel,
      contents: `Language: ${language}\n\nCode:\n${code}`,
      // Keeping the instructions apart from the code makes it harder for text
      // inside a snippet to change what the AI was asked to do.
      config: { systemInstruction: INSTRUCTIONS[action], abortSignal: signal },
    });
    for await (const chunk of stream) {
      if (chunk.text) yield chunk.text;
    }
  } catch (err) {
    if (signal?.aborted) return;
    throw toHttpError(err);
  }
}

// Turns text into a list of numbers that captures its meaning.
async function embed(text) {
  try {
    const result = await getClient().models.embedContent({
      model: env.geminiEmbeddingModel,
      contents: text,
      config: { outputDimensionality: EMBEDDING_SIZE },
    });
    return result.embeddings[0].values;
  } catch (err) {
    throw toHttpError(err);
  }
}

module.exports = {
  isConfigured: () => Boolean(env.geminiApiKey),
  streamAnswer,
  embed,
};
