// Small checks used by every route. Each one either returns a clean value
// or throws an HttpError (400) with a message the app can show to the user.

import crypto from 'node:crypto';
import { HttpError } from './httpError.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value) => typeof value === 'string' && UUID.test(value);

// The app makes the id so it can show the new item at once. We accept that id
// if it is a valid UUID, and make our own id otherwise.
export const newId = (given) => (isUuid(given) ? given.toLowerCase() : crypto.randomUUID());

export const nowIso = () => new Date().toISOString();

export const invalid = (message) => new HttpError(400, 'VALIDATION_ERROR', message);

// Trims text, squashes extra spaces and checks the length.
export function text(value, label, { max = 120, required = true } = {}) {
  const clean = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  if (!clean && required) throw invalid(`${label} is required.`);
  if (clean.length > max) throw invalid(`${label} must be ${max} characters or less.`);
  return clean;
}

export function oneOf(value, options, label) {
  if (!options.includes(value)) throw invalid(`Pick a valid ${label}.`);
  return value;
}

// Accepts "2026-12-01" only. Returns null when optional and empty.
export function dateText(value, label, { required = true } = {}) {
  if (!value) {
    if (required) throw invalid(`${label} is required.`);
    return null;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`))) {
    throw invalid(`${label} must be a real date.`);
  }
  return value;
}

export function hexColor(value, label) {
  if (!/^#[0-9a-f]{6}$/i.test(value ?? '')) throw invalid(`${label} must be a colour like #E30613.`);
  return value.toLowerCase();
}

export function optionalUrl(value) {
  const clean = (value ?? '').trim();
  if (clean && !/^https?:\/\/\S+$/i.test(clean)) {
    throw invalid('The logo must be a web link that starts with http:// or https://.');
  }
  return clean;
}

export function requireUuid(value, label) {
  if (!isUuid(value)) throw invalid(`${label} is not a valid id.`);
  return value.toLowerCase();
}
