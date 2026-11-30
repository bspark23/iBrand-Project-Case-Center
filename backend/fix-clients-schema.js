// Fix clients table schema - remove old brand_colors column
import { DatabaseSync } from 'node:sqlite';
import { config } from './src/config.js';

const db = new DatabaseSync(config.dbPath);

console.log('Fixing clients table schema...');

try {
  // Disable foreign keys temporarily
  db.exec('PRAGMA foreign_keys = OFF');
  
  // Start transaction
  db.exec('BEGIN');

  // Create new table with correct schema
  db.exec(`
    CREATE TABLE clients_new (
      id              TEXT PRIMARY KEY,
      name            TEXT NOT NULL,
      logo_url        TEXT NOT NULL DEFAULT '',
      brand_primary   TEXT NOT NULL,
      brand_secondary TEXT NOT NULL,
      created_at      TEXT NOT NULL
    )
  `);

  // Copy data from old table, using brand_primary/secondary if they exist, otherwise defaults
  db.exec(`
    INSERT INTO clients_new (id, name, logo_url, brand_primary, brand_secondary, created_at)
    SELECT id, name, 
           COALESCE(logo_url, ''), 
           COALESCE(brand_primary, '#e30613'), 
           COALESCE(brand_secondary, '#0d1117'), 
           created_at
    FROM clients
  `);

  // Drop old table
  db.exec('DROP TABLE clients');

  // Rename new table
  db.exec('ALTER TABLE clients_new RENAME TO clients');

  // Commit transaction
  db.exec('COMMIT');
  
  // Re-enable foreign keys
  db.exec('PRAGMA foreign_keys = ON');

  console.log('✅ Schema fixed successfully!');
  
  // Verify
  const columns = db.prepare("PRAGMA table_info(clients)").all();
  console.log('\nNew schema:');
  columns.forEach(col => {
    console.log(`  ${col.name} (${col.type})`);
  });

} catch (err) {
  db.exec('ROLLBACK');
  console.error('❌ Migration failed:', err.message);
  process.exit(1);
}
