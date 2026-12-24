const { z } = require('zod');

const LANGUAGES = [
  'javascript', 'typescript', 'python', 'java', 'cpp', 'c', 'csharp', 'go',
  'rust', 'php', 'ruby', 'kotlin', 'swift', 'sql', 'shell', 'html', 'css',
  'json', 'yaml', 'markdown', 'plaintext',
];

const text = (name) => z.string({ error: `${name} is required.` });
const language = z.enum(LANGUAGES, { error: 'Please choose a language from the list.' });
const code = text('Code')
  .refine((value) => value.trim().length > 0, 'Code is required.')
  .refine((value) => value.length <= 100_000, 'Code can be at most 100,000 characters.');

const register = z.object({
  username: text('Username')
    .trim()
    .min(3, 'Username needs at least 3 characters.')
    .max(30, 'Username can be at most 30 characters.')
    .regex(/^[\w .-]+$/, 'Username can use letters, numbers, spaces, dots, dashes and underscores.'),
  email: text('Email').trim().toLowerCase().pipe(z.email('Please enter a valid email address.')),
  password: text('Password')
    .min(8, 'Password needs at least 8 characters.')
    // bcrypt ignores everything after 72 bytes, so refuse it openly.
    .refine((value) => Buffer.byteLength(value) <= 72, 'Password is too long.'),
});

// Looser than register, so accounts made before these rules can still sign in.
const login = z.object({
  email: text('Email').trim().min(1, 'Email is required.'),
  password: text('Password').min(1, 'Password is required.'),
});

const tags = z
  .array(z.string().trim().toLowerCase().min(1).max(30, 'Each tag can be at most 30 characters.'))
  .max(10, 'You can add up to 10 tags.')
  .transform((list) => [...new Set(list)]);

const snippetFields = {
  title: text('Title').trim().min(1, 'Title is required.').max(120, 'Title can be at most 120 characters.'),
  language,
  code,
  tags,
  aiExplanation: z.string().max(50_000),
};

const createSnippet = z.object({
  ...snippetFields,
  tags: tags.default([]),
  aiExplanation: snippetFields.aiExplanation.default(''),
});

const updateSnippet = z.object({ ...snippetFields, isFavorite: z.boolean() }).partial();

const listSnippets = z.object({
  q: z.string().trim().max(200).default(''),
  mode: z.enum(['keyword', 'smart']).default('keyword'),
  language: language.optional(),
  favorite: z.stringbool().default(false),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

const idParam = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'That snippet address is not valid.'),
});

const askAi = z.object({
  action: z.enum(['explain', 'review']),
  code: code.refine((value) => value.length <= 30_000, 'The AI can read up to 30,000 characters at a time.'),
  language,
});

module.exports = {
  LANGUAGES, register, login, createSnippet, updateSnippet, listSnippets, idParam, askAi,
};
