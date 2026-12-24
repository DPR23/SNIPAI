// The signed-in user and their token, kept in localStorage so a page refresh
// doesn't sign them out. Storage can be blocked, so every access is guarded.
const KEY = 'snipai.session';

export function loadSession() {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function storeSession(session) {
  try {
    if (session) localStorage.setItem(KEY, JSON.stringify(session));
    else localStorage.removeItem(KEY);
  } catch {
    // Without storage the session simply lasts until the tab closes.
  }
}
