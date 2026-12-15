/**
 * Starts the API with the in-memory database, for trying out the app without
 * Supabase:  npm run dev:memory
 * Everything you create is lost when you stop the server.
 */
process.env.DEV_MEMORY_DB = 'true';
process.env.DEV_SIMULATOR ??= 'true';
process.env.DATABASE_URL ??= 'memory://pglite';
process.env.JWT_ACCESS_SECRET ??= 'development-only-secret-development-only-secret';
process.env.COOKIE_SECURE ??= 'false';

await import('../src/server.js');
