// Migration script to update the database schema
// Run this once: node migrate-db.js

import { DatabaseSync } from 'node:sqlite';
import { config } from './src/config.js';

const db = new DatabaseSync(config.dbPath);

console.log('Migrating database...');

try {
  // Check if brand_primary column exists in clients
  const clientColumns = db.prepare("PRAGMA table_info(clients)").all();
  const hasBrandColumns = clientColumns.some(col => col.name === 'brand_primary');
  
  if (!hasBrandColumns) {
    console.log('Adding brand_primary and brand_secondary columns to clients table...');
    db.exec(`
      ALTER TABLE clients ADD COLUMN brand_primary TEXT NOT NULL DEFAULT '#e30613';
      ALTER TABLE clients ADD COLUMN brand_secondary TEXT NOT NULL DEFAULT '#0d1117';
    `);
    console.log('✓ Brand columns added successfully');
  } else {
    console.log('✓ Brand columns already exist');
  }

  // Check if original_name column exists in media
  const mediaColumns = db.prepare("PRAGMA table_info(media)").all();
  const hasOriginalName = mediaColumns.some(col => col.name === 'original_name');
  
  if (!hasOriginalName) {
    console.log('Adding original_name column to media table...');
    db.exec(`
      ALTER TABLE media ADD COLUMN original_name TEXT NOT NULL DEFAULT '';
    `);
    console.log('✓ original_name column added successfully');
  } else {
    console.log('✓ original_name column already exists');
  }

  // Check if stored_name column exists in media
  const hasStoredName = mediaColumns.some(col => col.name === 'stored_name');
  
  if (!hasStoredName) {
    console.log('Adding stored_name column to media table...');
    db.exec(`
      ALTER TABLE media ADD COLUMN stored_name TEXT NOT NULL DEFAULT '';
    `);
    console.log('✓ stored_name column added successfully');
  } else {
    console.log('✓ stored_name column already exists');
  }

  console.log('\n✅ Migration complete!');
} catch (err) {
  console.error('❌ Migration failed:', err.message);
  process.exit(1);
}
