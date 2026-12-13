const key = 'userInfo';
let memory;

export function readAuthSession() {
  try {
    const tab = sessionStorage.getItem(key);
    if (tab !== null) return tab || null;
    if (memory !== undefined) return memory;
    const remembered = localStorage.getItem(key);
    sessionStorage.setItem(key, remembered || '');
    return remembered;
  } catch {
    return memory ?? null;
  }
}

export function writeAuthSession(user, { remember = false } = {}) {
  const previous = readAuthSession();
  const value = user ? JSON.stringify(user) : '';
  memory = value || null;
  try { sessionStorage.setItem(key, value); } catch { /* keep the current session in memory */ }
  try {
    const remembered = localStorage.getItem(key);
    const rememberedToken = remembered && JSON.parse(remembered)?.token;
    const previousToken = previous && JSON.parse(previous)?.token;
    if (remember || (previousToken && rememberedToken === previousToken)) {
      if (value) localStorage.setItem(key, value);
      else localStorage.removeItem(key);
    }
  } catch { /* the current tab can still use its own session */ }
}
