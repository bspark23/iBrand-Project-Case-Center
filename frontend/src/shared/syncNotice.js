// A message banner for problems saving to the server.
// The stores call reportSyncError() when a save fails. The Layout shows the banner
// until the user dismisses it.

import { useSyncExternalStore } from 'react';

let current = null; // { message } or null
const listeners = new Set();

const notify = () => listeners.forEach((listener) => listener());

export function reportSyncError(message) {
  current = { message, at: Date.now() };
  notify();
}

export function dismissSyncError() {
  current = null;
  notify();
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const getSnapshot = () => current;

// Components use this to read the current message.
export function useSyncError() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
