// The app's copy of the data, kept in memory.
//
// How it works, in four steps:
//   1. When the app starts, loadAll() asks the server for everything (GET /api/bootstrap).
//   2. Pages read the data with hooks such as useProjects(). They update by themselves.
//   3. When someone changes something, commit() updates the screen straight away,
//      then sends the change to the server in the background.
//   4. If the server refuses a change, the user sees why, and loadAll() reloads the real data,
//      so the screen always ends up matching the database.
//
// Only the store files (m1-projects/store.js, taskStore.js and so on) should call commit().
// Pages should call those store functions instead.

import { useSyncExternalStore } from 'react';
import { api } from './api.js';
import { notify } from './notify.js';

const EMPTY = { clients: [], projects: [], tasks: [], team: [], equipment: [], media: [], share_links: [] };

let state = { ...EMPTY, ready: false, loadError: null };
const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener());
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const getState = () => state;
const setState = (patch) => {
  state = { ...state, ...patch };
  emit();
};

// Read the whole data set in a component.
export const useData = () => useSyncExternalStore(subscribe, getState, getState);

// Read the data set outside a component (inside store functions, for example).
export const getData = getState;

// Downloads everything from the server. Called on start, and again after a failed change.
export async function loadAll() {
  try {
    const data = await api.get('/api/bootstrap');
    setState({ ...EMPTY, ...data, ready: true, loadError: null });
  } catch (err) {
    setState({ loadError: err.message });
  }
}

// Shows the change now, then saves it. `patch` holds the new lists (for example { projects: [...] }).
// `send` is a function that calls the server and returns a promise.
export function commit(patch, send) {
  setState(patch);
  send().catch((err) => {
    notify.error(err.message || 'That change could not be saved. It has been undone.');
    loadAll();
  });
}

// For changes that must wait for the server, such as file uploads.
// `send` returns the server's answer, and `toPatch(answer, currentData)` says what to change on screen.
// Errors are thrown to the caller, who shows them next to the form.
export async function sendAndStore(send, toPatch) {
  const answer = await send();
  setState(toPatch(answer, getState()));
  return answer;
}
