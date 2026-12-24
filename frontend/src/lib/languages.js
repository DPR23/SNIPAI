// Must match the list in backend/src/schemas.js. The ids are Monaco's.
export const LANGUAGES = [
  { id: 'javascript', name: 'JavaScript', color: '#eab308' },
  { id: 'typescript', name: 'TypeScript', color: '#3178c6' },
  { id: 'python', name: 'Python', color: '#3776ab' },
  { id: 'java', name: 'Java', color: '#e76f00' },
  { id: 'cpp', name: 'C++', color: '#f34b7d' },
  { id: 'c', name: 'C', color: '#555555' },
  { id: 'csharp', name: 'C#', color: '#178600' },
  { id: 'go', name: 'Go', color: '#00add8' },
  { id: 'rust', name: 'Rust', color: '#b7410e' },
  { id: 'php', name: 'PHP', color: '#4f5d95' },
  { id: 'ruby', name: 'Ruby', color: '#cc342d' },
  { id: 'kotlin', name: 'Kotlin', color: '#a97bff' },
  { id: 'swift', name: 'Swift', color: '#f05138' },
  { id: 'sql', name: 'SQL', color: '#e38c00' },
  { id: 'shell', name: 'Shell', color: '#4eaa25' },
  { id: 'html', name: 'HTML', color: '#e34c26' },
  { id: 'css', name: 'CSS', color: '#663399' },
  { id: 'json', name: 'JSON', color: '#737373' },
  { id: 'yaml', name: 'YAML', color: '#cb171e' },
  { id: 'markdown', name: 'Markdown', color: '#083fa1' },
  { id: 'plaintext', name: 'Plain text', color: '#a3a3a3' },
];

export const findLanguage = (id) =>
  LANGUAGES.find((l) => l.id === id) || { id, name: id, color: '#a3a3a3' };
