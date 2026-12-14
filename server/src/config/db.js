import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import { PGlite } from '@electric-sql/pglite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const { Pool } = pg;

let pool = null;
let pglite = null;
let dbMode = 'uninitialized';

/**
 * Initialize PostgreSQL connection.
 * Uses standard PostgreSQL (`pg.Pool`) when DATABASE_URL is provided.
 * Falls back to embedded PostgreSQL (`PGlite`) in local development when DATABASE_URL is empty.
 */
export async function initDatabase() {
  if (dbMode !== 'uninitialized') {
    return { mode: dbMode };
  }

  const databaseUrl = (process.env.DATABASE_URL || '').trim();

  if (databaseUrl) {
    pool = new Pool({ connectionString: databaseUrl });
    await pool.query('SELECT 1');
    dbMode = 'postgresql';
    console.log('[DB] Connected to external PostgreSQL via DATABASE_URL');
  } else {
    const dataDir = process.env.PGLITE_DATA_DIR || path.resolve(__dirname, '../../.pglite-data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    pglite = new PGlite(dataDir);
    await pglite.waitReady;
    dbMode = 'pglite';
    console.log(`[DB] DATABASE_URL not set; using embedded PostgreSQL (PGlite) at ${dataDir}`);
  }

  // Apply schema.sql idempotently
  const schemaPath = path.resolve(__dirname, '../db/schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  if (dbMode === 'postgresql') {
    await pool.query(schemaSql);
  } else {
    await pglite.exec(schemaSql);
  }

  return { mode: dbMode };
}

/**
 * Run a parameterized PostgreSQL query (`$1`, `$2`, ...).
 */
export async function query(text, params = []) {
  if (dbMode === 'uninitialized') {
    await initDatabase();
  }
  if (dbMode === 'postgresql') {
    return pool.query(text, params);
  }
  return pglite.query(text, params);
}

/**
 * Return current database driver mode ('postgresql' | 'pglite').
 */
export function getDbMode() {
  return dbMode;
}

/**
 * Gracefully close DB connections.
 */
export async function closeDatabase() {
  if (pool) {
    await pool.end();
    pool = null;
  }
  if (pglite) {
    await pglite.close();
    pglite = null;
  }
  dbMode = 'uninitialized';
}
