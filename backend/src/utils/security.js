// Passwords for share links, and the short-lived "unlocked" tokens.
// Uses Node's built-in scrypt instead of bcrypt, so no extra package is needed.
// Both functions are plain and small on purpose, so they are easy to audit.

import crypto from 'node:crypto';
import { config } from '../config.js';

// Stored format: scrypt$<salt>$<hash>
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function checkPassword(password, stored) {
  const [, salt, hash] = stored.split('$');
  const attempt = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(attempt, Buffer.from(hash, 'hex'));
}

// After the right password, the app gets a token that is valid for 2 hours.
// The token is "<expiry in ms>.<signature>", where the signature covers the share token and the expiry.
const UNLOCK_MINUTES = 120;

function sign(linkToken, expiresAt) {
  return crypto.createHmac('sha256', config.shareSecret).update(`${linkToken}|${expiresAt}`).digest('base64url');
}

export function makeAccessToken(linkToken) {
  const expiresAt = Date.now() + UNLOCK_MINUTES * 60 * 1000;
  return `${expiresAt}.${sign(linkToken, expiresAt)}`;
}

export function isAccessTokenValid(accessToken, linkToken) {
  if (typeof accessToken !== 'string') return false;
  const [expiry, signature] = accessToken.split('.');
  const expiresAt = Number(expiry);
  if (!signature || !(expiresAt > Date.now())) return false;

  const expected = Buffer.from(sign(linkToken, expiresAt));
  const given = Buffer.from(signature);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}
