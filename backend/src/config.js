// All settings come from environment variables, with safe defaults for local work.
// Put real values in backend/.env (never committed). See .env.example.

import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The backend folder (one level up from src/).
const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const config = {
  port: Number(process.env.PORT) || 4000,
  nodeEnv: process.env.NODE_ENV || 'development',

  // The SQLite database file. Created automatically on first start.
  dbPath: process.env.DB_PATH || path.join(backendRoot, 'data', 'ipcc.db'),

  // Where uploaded images, videos and PDFs are saved.
  uploadDir: process.env.UPLOAD_DIR || path.join(backendRoot, 'uploads'),
  uploadMaxBytes: 8 * 1024 * 1024, // 8 MB per file

  // Signs the short-lived tokens that unlock password-protected share links.
  // Set SHARE_SECRET in production. Without it, a new secret is made on every
  // start, which means people must enter share-link passwords again after a restart.
  shareSecret: process.env.SHARE_SECRET || crypto.randomBytes(32).toString('hex'),
};
