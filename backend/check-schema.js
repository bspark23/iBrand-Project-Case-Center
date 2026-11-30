// Check current database schema
import { DatabaseSync } from 'node:sqlite';
import { config } from './src/config.js';

const db = new DatabaseSync(config.dbPath);

console.log('Current clients table schema:');
const columns = db.prepare("PRAGMA table_info(clients)").all();
columns.forEach(col => {
  console.log(`  ${col.name} (${col.type}) ${col.notnull ? 'NOT NULL' : 'NULL'} ${col.dflt_value ? `DEFAULT ${col.dflt_value}` : ''}`);
});

console.log('\nChecking for data...');
const count = db.prepare("SELECT COUNT(*) as count FROM clients").get();
console.log(`  ${count.count} clients in database`);
