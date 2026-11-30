// Rebuild media table to remove the old file_name column
import { DatabaseSync } from 'node:sqlite';
import { config } from './src/config.js';

const db = new DatabaseSync(config.dbPath);

console.log('Current media columns:', db.prepare("PRAGMA table_info(media)").all().map(c => c.name).join(', '));

try {
  db.exec('PRAGMA foreign_keys = OFF');
  db.exec('BEGIN');

  // Create the correct table
  db.exec(`
    CREATE TABLE media_new (
      id            TEXT PRIMARY KEY,
      project_id    TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      original_name TEXT NOT NULL,
      stored_name   TEXT NOT NULL,
      media_type    TEXT NOT NULL CHECK (media_type IN ('image', 'video', 'document')),
      mime_type     TEXT NOT NULL,
      size_bytes    INTEGER NOT NULL,
      tags          TEXT NOT NULL DEFAULT '[]',
      created_at    TEXT NOT NULL
    )
  `);

  // Copy data - use original_name if exists, else fall back to file_name
  const cols = db.prepare("PRAGMA table_info(media)").all().map(c => c.name);
  const hasOriginalName = cols.includes('original_name');
  const hasFileName = cols.includes('file_name');
  const nameCol = hasOriginalName ? 'COALESCE(original_name, file_name, \'\')' 
                : hasFileName     ? 'COALESCE(file_name, \'\')'
                : "''";

  db.exec(`
    INSERT INTO media_new (id, project_id, original_name, stored_name, media_type, mime_type, size_bytes, tags, created_at)
    SELECT id, project_id, ${nameCol}, stored_name, media_type, mime_type, size_bytes, tags, created_at
    FROM media
  `);

  db.exec('DROP TABLE media');
  db.exec('ALTER TABLE media_new RENAME TO media');
  db.exec('CREATE INDEX IF NOT EXISTS idx_media_project ON media (project_id)');

  db.exec('COMMIT');
  db.exec('PRAGMA foreign_keys = ON');

  console.log('✅ Media table fixed!');
  console.log('New columns:', db.prepare("PRAGMA table_info(media)").all().map(c => c.name).join(', '));
} catch (err) {
  db.exec('ROLLBACK');
  console.error('❌ Failed:', err.message);
  process.exit(1);
}
