const { GoogleGenAI, ThinkingLevel } = require('@google/genai');
const env = require('../config/env');
const HttpError = require('../utils/HttpError');

const EMBEDDING_SIZE = 768;
const TIME_LIMIT_MS = 60_000;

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
  client ??= new GoogleGenAI({
    apiKey: env.geminiApiKey,
    // The library defaults to v1, but this app has always used v1beta.
    apiVersion: 'v1beta',
    // Gemini is often busy for a second or two, so try again before giving up.
    httpOptions: { retryOptions: { attempts: 3 } },
  });
  return client;
}

// Turns Gemini's errors into ones that say what to do about them.
function toHttpError(err) {
  if (err instanceof HttpError) return err;
  console.error('Gemini error:', err.status, err.message);

  const isKeyProblem = [401, 403].includes(err.status) || /api[ _]key/i.test(err.message);
  if (isKeyProblem) {
    return new HttpError(503, 'Gemini refused this server’s API key. The site owner needs to check it.');
  }
  if (err.status === 404) {
    return new HttpError(503, `Gemini has no model called “${env.geminiModel}”. The site owner needs to change it.`);
  }
  if (err.status === 429) {
    return new HttpError(429, 'The AI has reached its usage limit. Please try again in a minute.');
  }
  if (err.status >= 500) {
    return new HttpError(503, 'Gemini is very busy right now. Please try again in a minute.');
  }
  return new HttpError(503, `The AI could not answer (Gemini error ${err.status || 'unknown'}).`);
}

// Yields the answer piece by piece as Gemini writes it.
async function* streamAnswer({ action, code, language, signal }) {
  const timeLimit = AbortSignal.timeout(TIME_LIMIT_MS);
  let isEmpty = true;
  try {
    const stream = await getClient().models.generateContentStream({
      model: env.geminiModel,
      contents: `Language: ${language}\n\nCode:\n${code}`,
      // Keeping the instructions apart from the code makes it harder for text
      // inside a snippet to change what the AI was asked to do.
      config: {
        systemInstruction: INSTRUCTIONS[action],
        // Gemini reasons before it writes. A low level means a much shorter
        // wait, and is plenty for a snippet.
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        abortSignal: signal ? AbortSignal.any([signal, timeLimit]) : timeLimit,
      },
    });
    for await (const chunk of stream) {
      if (!chunk.text) continue;
      isEmpty = false;
      yield chunk.text;
    }
    if (isEmpty) throw new HttpError(503, 'The AI sent back an empty answer. Please try again.');
  } catch (err) {
    if (signal?.aborted) return;
    if (timeLimit.aborted) throw new HttpError(503, 'The AI took too long. Please try again.');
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
