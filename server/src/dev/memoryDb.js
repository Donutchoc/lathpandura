/**
 * DEVELOPMENT ONLY: a real PostgreSQL that runs inside Node (PGlite), built
 * from the SQL files in /database. It lets the whole app be tried out before
 * the Supabase database is ready. Data is kept only while the server runs.
 *
 * Never used by `npm start`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { databaseDir } from '../core/databaseDir.js';
import { executor, setDbImplementation } from '../core/db.js';
import { logger } from '../core/logger.js';

const DATABASE_DIR = databaseDir;

/** Runs every SQL file in the same order a person would run them in Supabase. */
async function loadSqlFiles(pglite) {
  for (const folder of ['migrations', 'functions_triggers', 'seeds']) {
    const dir = path.join(DATABASE_DIR, folder);
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
      try {
        await pglite.exec(fs.readFileSync(path.join(dir, file), 'utf8'));
      } catch (err) {
        throw new Error(`SQL file ${folder}/${file} failed: ${err.message}`, { cause: err });
      }
    }
    logger.info(`in-memory database: ${folder} loaded`);
  }
}

export async function useMemoryDatabase() {
  const pglite = new PGlite({
    extensions: { pg_trgm },
    // Same type handling as the pg driver: bigint as number, DATE as text.
    parsers: { 20: (value) => Number.parseInt(value, 10), 1082: (value) => value },
  });
  await loadSqlFiles(pglite);

  const wrap = (runner) =>
    executor({
      async query(text, params) {
        const result = await runner.query(text, params);
        return { rows: result.rows, rowCount: result.rows.length || result.affectedRows || 0 };
      },
    });

  setDbImplementation({
    query: (text, params) => wrap(pglite).query(text, params),
    tx: (fn) => pglite.transaction((tx) => fn(wrap(tx))),
    close: () => pglite.close(),
  });
  return pglite;
}
