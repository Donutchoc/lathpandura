import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { databaseDir } from '../../src/core/databaseDir.js';
import { executor, setDbImplementation } from '../../src/core/db.js';

const DATABASE_DIR = databaseDir;

/**
 * Starts a real PostgreSQL in memory (PGlite), runs every SQL file from the
 * database folder in the same order a person would, and points the server's
 * db module at it. So the tests also prove that the SQL files work.
 */
export async function createTestDb() {
  const pglite = new PGlite({
    extensions: { pg_trgm },
    parsers: { 20: (value) => Number.parseInt(value, 10), 1082: (value) => value },
  });

  for (const folder of ['migrations', 'functions_triggers', 'seeds']) {
    const dir = path.join(DATABASE_DIR, folder);
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
      try {
        await pglite.exec(fs.readFileSync(path.join(dir, file), 'utf8'));
      } catch (err) {
        throw new Error(`SQL file ${folder}/${file} failed: ${err.message}`, { cause: err });
      }
    }
  }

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
