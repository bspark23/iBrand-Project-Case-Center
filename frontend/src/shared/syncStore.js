// A "collection" is one list kept in the app's memory and mirrored to the backend.
// Clients, projects, team members, tasks, equipment, media and share links are all collections.
//
// How it works, step by step:
//   1. load() fetches the whole list from the server. The app does this once, when it starts.
//   2. Pages read the list with use() inside a component, or get() in plain code.
//   3. save() changes the list on screen straight away, then sends the change to the server.
//      The user never waits for the server to show the change.
//   4. When the server answers, onReply() swaps in the saved copy (it may have extra fields).
//   5. If the server refuses the change, the app shows an error banner and reloads the
//      list, so the screen goes back to what is really saved.

import { useSyncExternalStore } from 'react';
import { api } from './api.js';
import { reportSyncError } from './syncNotice.js';

export function createCollection(name, listPath) {
  let items = [];
  const listeners = new Set();

  const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const notify = () => listeners.forEach((listener) => listener());
  const get = () => items;

  // Replaces the whole list and tells the screen to redraw.
  function set(next) {
    items = next;
    notify();
  }

  // Fetches the list from the server.
  async function load() {
    set(await api.get(listPath));
  }

  // Use inside a component. The component redraws when the list changes.
  function use() {
    return useSyncExternalStore(subscribe, get, get);
  }

  // Changes the list locally, then sends the change to the server in the background.
  //   applyLocally(list)  -> the new list, shown at once
  //   send()              -> a promise from api.post / api.patch / api.delete
  //   onReply(list, saved) -> optional: the new list after the server has answered
  function save(applyLocally, send, onReply) {
    set(applyLocally(items));
    send().then(
      (reply) => {
        if (onReply) set(onReply(items, reply));
      },
      (err) => {
        reportSyncError(`${name} could not be saved: ${err.message}`);
        // Show what is really stored, not the change that failed.
        load().catch(() => {});
      }
    );
  }

  return { name, get, use, load, set, save };
}

// Replaces one item (matched by id) with the saved copy from the server.
export const replaceById = (list, saved) => list.map((item) => (item.id === saved.id ? saved : item));
