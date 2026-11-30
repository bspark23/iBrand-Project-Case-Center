import crypto from 'node:crypto';
import { config } from '../../config.js';

// Password and token helpers for share links. Uses only Node's built-in crypto.

// Turns a password into a salted hash. Format: "salt:hash".
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

// Compares a typed password with the stored "salt:hash". The comparison takes the same
// time whether the password is right or wrong, so timing can't reveal anything.
export function checkPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const attempt = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(attempt, Buffer.from(hash, 'hex'));
}

// A random token for the link address, e.g. "x3Qp...". About 24 characters.
export const newToken = () => crypto.randomBytes(18).toString('base64url');

const sign = (token, expiresMs) =>
  crypto.createHmac('sha256', config.shareSecret).update(`${token}:${expiresMs}`).digest('hex');

// After the password is right, the browser gets a token that stops working after an hour.
export function makeAccessToken(token) {
  const expires = Date.now() + config.shareAccessMinutes * 60 * 1000;
  return { value: `${expires}.${sign(token, expires)}`, expires };
}

// Is this access token valid for this link and not yet expired?
export function checkAccessToken(token, value) {
  if (typeof value !== 'string') return false;
  const [expiresText, signature] = value.split('.');
  const expires = Number(expiresText);
  if (!signature || !Number.isFinite(expires) || expires < Date.now()) return false;

  const expected = Buffer.from(sign(token, expires));
  const given = Buffer.from(signature);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}
