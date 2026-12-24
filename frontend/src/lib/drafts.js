// Unsaved edits are copied to this browser, so a crash, a refresh or an expired
// login never costs the user their work. Keys include the user id, because two
// people may share one computer.
const PREFIX = 'snipai.draft';
const keyFor = (userId, snippetId) => `${PREFIX}.${userId}.${snippetId || 'new'}`;

export function loadDraft(userId, snippetId) {
  try {
    return JSON.parse(localStorage.getItem(keyFor(userId, snippetId)));
  } catch {
    return null;
  }
}

export function storeDraft(userId, snippetId, draft) {
  try {
    localStorage.setItem(keyFor(userId, snippetId), JSON.stringify(draft));
  } catch {
    // Storage is full or blocked. The user can still save normally.
  }
}

export function clearDraft(userId, snippetId) {
  try {
    localStorage.removeItem(keyFor(userId, snippetId));
  } catch {
    // Nothing was stored, so there is nothing to clear.
  }
}

export function clearAllDrafts() {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(PREFIX))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    // Same as above.
  }
}
