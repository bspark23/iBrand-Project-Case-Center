// Check projects table schema
import { DatabaseSync } from 'node:sqlite';
import { config } from './src/config.js';

const db = new DatabaseSync(config.dbPath);

console.log('Current projects table schema:');
const columns = db.prepare("PRAGMA table_info(projects)").all();
columns.forEach(col => {
  console.log(`  ${col.name} (${col.type}) ${col.notnull ? 'NOT NULL' : 'NULL'}`);
});

console.log('\nExpected columns:');
console.log('  id, client_id, title, type, status, start_date, end_date,');
console.log('  is_published, published_at, created_by, created_at, updated_at');

const count = db.prepare("SELECT COUNT(*) as count FROM projects").get();
console.log(`\n${count.count} projects in database`);
