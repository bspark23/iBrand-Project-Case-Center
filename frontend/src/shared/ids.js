// Makes the ids for new records. The app makes the id itself, so it can show the
// new item straight away, before the server has answered.

export function newId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  // Fallback for older browsers and for pages opened over plain http on a local network.
  return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
}

export const nowIso = () => new Date().toISOString();
