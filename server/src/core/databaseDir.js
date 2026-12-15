/**
 * Finds the project's `database/` folder (the SQL files), wherever the server
 * folder happens to sit in the repository.
 *
 * It walks up from this file until it finds a folder called `database` that
 * contains `migrations`. That way the in-memory database and the tests keep
 * working whether the server is at `<repo>/server` (while this module is
 * developed on its own) or at `<repo>/web/server` (the group repository), and
 * they keep working if the folders are moved again.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MAX_LEVELS = 12;

export function findDatabaseDir(startDir = HERE) {
  let dir = path.resolve(startDir);

  for (let level = 0; level < MAX_LEVELS; level += 1) {
    const candidate = path.join(dir, 'database');
    if (fs.existsSync(path.join(candidate, 'migrations'))) return candidate;

    const parent = path.dirname(dir);
    if (parent === dir) break; // reached the drive root
    dir = parent;
  }

  throw new Error(
    `Cannot find the SQL folder. Expected a "database" folder containing "migrations" ` +
      `somewhere above ${startDir}.`,
  );
}

/** The folder holding migrations/, functions_triggers/ and seeds/. */
export const databaseDir = findDatabaseDir();
