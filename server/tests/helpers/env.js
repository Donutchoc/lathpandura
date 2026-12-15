// Runs before every test file. Tests never read server/.env and never reach
// the real database: they use an in-memory PostgreSQL (see testDb.js).
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-only-secret-test-only-secret-test-only';
delete process.env.DATABASE_URL;
