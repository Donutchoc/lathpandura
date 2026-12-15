import fs from 'node:fs';
import pg from 'pg';
import { config } from './config.js';
import { logger } from './logger.js';

// bigint ids and counts fit safely in a JS number for this system.
pg.types.setTypeParser(20, (value) => Number.parseInt(value, 10));
// Keep DATE as 'YYYY-MM-DD' text. A JS Date would shift it by the time zone.
pg.types.setTypeParser(1082, (value) => value);

const toCamel = (key) => key.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
const toSnake = (key) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

function mapKeys(value, fn) {
  if (Array.isArray(value)) return value.map((v) => mapKeys(v, fn));
  if (Object.prototype.toString.call(value) === '[object Object]') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[fn(k)] = mapKeys(v, fn);
    return out;
  }
  return value;
}

/** snake_case rows from the database -> camelCase objects for the code. */
export const camelize = (value) => mapKeys(value, toCamel);
/** camelCase objects -> snake_case, for JSON sent into SQL. */
export const snakeize = (value) => mapKeys(value, toSnake);

function sslOptions() {
  if (!config.dbSsl) return false;
  if (config.dbSslCaFile) {
    return { ca: fs.readFileSync(config.dbSslCaFile, 'utf8'), rejectUnauthorized: true };
  }
  // Encrypted, but the server certificate is not verified. Set DB_SSL_CA_FILE
  // to the certificate downloaded from the Supabase dashboard to verify it.
  return { rejectUnauthorized: false };
}

let pool = null;

function getPool() {
  if (!pool) {
    pool = new pg.Pool({
      connectionString: config.databaseUrl,
      max: config.dbPoolMax,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      statement_timeout: 20_000,
      application_name: 'lathpandura-api',
      ssl: sslOptions(),
    });
    pool.on('error', (err) => logger.error({ err }, 'Unexpected database pool error'));
  }
  return pool;
}

/**
 * Wraps anything with a pg-style query() so results come back camelCased.
 * Queries sent through one executor run one after another, so code inside a
 * transaction may use Promise.all without sending two statements at once on
 * the same connection.
 */
export function executor(runner) {
  let tail = Promise.resolve();
  return {
    query(text, params = []) {
      const run = async () => {
        const result = await runner.query(text, params);
        return { rows: camelize(result.rows), rowCount: result.rowCount };
      };
      const pending = tail.then(run, run);
      tail = pending.catch(() => {});
      return pending;
    },
  };
}

const pgImplementation = {
  query: (text, params) => executor(getPool()).query(text, params),
  async tx(fn) {
    const client = await getPool().connect();
    try {
      await client.query('begin');
      const result = await fn(executor(client));
      await client.query('commit');
      return result;
    } catch (err) {
      await client.query('rollback').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  },
  async close() {
    if (pool) {
      await pool.end();
      pool = null;
    }
  },
};

let implementation = pgImplementation;

/** Tests replace the real pool with an in-memory database. */
export function setDbImplementation(custom) {
  implementation = custom ?? pgImplementation;
}

/**
 * db.query(text, params)  - one statement on any pooled connection
 * db.tx(async (q) => ...) - several statements in one transaction; use q.query
 */
export const db = {
  query: (text, params) => implementation.query(text, params),
  tx: (fn) => implementation.tx(fn),
  close: () => implementation.close?.(),
};
