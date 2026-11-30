// Add created_by column to projects table
import { DatabaseSync } from 'node:sqlite';
import { config } from './src/config.js';

const db = new DatabaseSync(config.dbPath);

console.log('Adding created_by column to projects table...');

try {
  db.exec('ALTER TABLE projects ADD COLUMN created_by TEXT');
  console.log('✅ Column added successfully!');
  
  // Verify
  const columns = db.prepare("PRAGMA table_info(projects)").all();
  console.log('\nUpdated schema:');
  columns.forEach(col => {
    console.log(`  ${col.name} (${col.type})`);
  });

} catch (err) {
  console.error('❌ Failed:', err.message);
  process.exit(1);
}
