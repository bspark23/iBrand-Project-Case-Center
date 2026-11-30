// Opens the database and creates the tables the first time the server starts.
//
// Every table matches docs/05-data-model.md, with a few additions:
//   - team_members stands in for `users` until login is built (no passwords here yet).
//   - Dates are stored as text ("2026-12-01") and timestamps as ISO text.
//   - Booleans are stored as 0 or 1, because SQLite has no boolean type.
//   - Tags are stored as a JSON list of text.
//
// Foreign keys make the database enforce links between tables, e.g. deleting a
// project also deletes its tasks, equipment and media records.

import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite'; // built into Node 22; prints a harmless "experimental" notice
import { config } from '../config.js';

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });

export const db = new DatabaseSync(config.dbPath);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

db.exec(`
  CREATE TABLE IF NOT EXISTS clients (
    id              TEXT PRIMARY KEY,
    name            TEXT NOT NULL,
    logo_url        TEXT NOT NULL DEFAULT '',
    brand_primary   TEXT NOT NULL,
    brand_secondary TEXT NOT NULL,
    created_at      TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS team_members (
    id           TEXT PRIMARY KEY,
    display_name TEXT NOT NULL,
    email        TEXT NOT NULL UNIQUE,
    job_title    TEXT NOT NULL DEFAULT '',
    role         TEXT NOT NULL CHECK (role IN ('intern', 'staff', 'admin')),
    created_at   TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS projects (
    id           TEXT PRIMARY KEY,
    client_id    TEXT NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
    title        TEXT NOT NULL,
    type         TEXT NOT NULL CHECK (type IN ('event', 'livestream', 'brand_film', 'documentary')),
    status       TEXT NOT NULL CHECK (status IN ('planning', 'active', 'delivered', 'archived')),
    start_date   TEXT NOT NULL,
    end_date     TEXT NOT NULL,
    is_published INTEGER NOT NULL DEFAULT 0,
    published_at TEXT,
    created_by   TEXT,
    created_at   TEXT NOT NULL,
    updated_at   TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id          TEXT PRIMARY KEY,
    project_id  TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    assignee_id TEXT REFERENCES team_members(id) ON DELETE SET NULL,
    title       TEXT NOT NULL,
    status      TEXT NOT NULL CHECK (status IN ('todo', 'in_progress', 'done')),
    due_date    TEXT,
    position    INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS equipment (
    id         TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    item_name  TEXT NOT NULL,
    quantity   INTEGER NOT NULL CHECK (quantity >= 1),
    checked    INTEGER NOT NULL DEFAULT 0,
    notes      TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS media (
    id            TEXT PRIMARY KEY,
    project_id    TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    original_name TEXT NOT NULL,
    stored_name   TEXT NOT NULL,
    media_type    TEXT NOT NULL CHECK (media_type IN ('image', 'video', 'document')),
    mime_type     TEXT NOT NULL,
    size_bytes    INTEGER NOT NULL,
    tags          TEXT NOT NULL DEFAULT '[]',
    created_at    TEXT NOT NULL
  );

  -- A share link points at a project (private progress view) or at a published case study.
  -- The database does not link target_id to one table, so the server checks it.
  CREATE TABLE IF NOT EXISTS share_links (
    id            TEXT PRIMARY KEY,
    target_type   TEXT NOT NULL CHECK (target_type IN ('project', 'case')),
    target_id     TEXT NOT NULL,
    token         TEXT NOT NULL UNIQUE,
    password_hash TEXT,
    expires_at    TEXT,
    created_at    TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_tasks_project     ON tasks (project_id, status, position);
  CREATE INDEX IF NOT EXISTS idx_equipment_project ON equipment (project_id);
  CREATE INDEX IF NOT EXISTS idx_media_project     ON media (project_id);
  CREATE INDEX IF NOT EXISTS idx_share_target      ON share_links (target_id);
`);
