// Add missing job_title column to team_members table
import { DatabaseSync } from 'node:sqlite';
import { config } from './src/config.js';
const db = new DatabaseSync(config.dbPath);

const cols = db.prepare("PRAGMA table_info(team_members)").all().map(c => c.name);
console.log('Current columns:', cols.join(', '));

if (!cols.includes('job_title')) {
  db.exec("ALTER TABLE team_members ADD COLUMN job_title TEXT NOT NULL DEFAULT ''");
  console.log('✅ job_title added');
} else {
  console.log('✅ job_title already exists');
}
