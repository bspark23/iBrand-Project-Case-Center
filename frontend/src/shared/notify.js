// Small messages that pop up in the corner ("Saved", "Could not save…").
// Usage: notify.success('Saved'), notify.error('Something went wrong')

import { useSyncExternalStore } from 'react';

let toasts = [];
const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener());
let nextId = 1;

function dismiss(id) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

function push(tone, message) {
  const id = nextId++;
  toasts = [...toasts, { id, tone, message }].slice(-4); // keep at most four on screen
  emit();
  // Errors stay a little longer so people have time to read them.
  setTimeout(() => dismiss(id), tone === 'error' ? 7000 : 3500);
}

export const notify = {
  success: (message) => push('success', message),
  error: (message) => push('error', message),
  info: (message) => push('info', message),
  dismiss,
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const getSnapshot = () => toasts;

export const useToasts = () => useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
