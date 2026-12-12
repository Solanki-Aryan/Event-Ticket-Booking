import { Client } from 'pg';

export default async function globalTeardown(): Promise<void> {
  const testDatabaseUrl = process.env.TEST_DATABASE_URL;
  if (!testDatabaseUrl) {
    throw new Error('TEST_DATABASE_URL is required to tear down the PostgreSQL test suite');
  }

  const testUrl = new URL(testDatabaseUrl);
  const dbName = testUrl.pathname.replace('/', '');
  if (!/^[a-z0-9_]+$/i.test(dbName) || !dbName.includes('test')) {
    throw new Error(
      `Refusing to tear down database "${dbName}" (name must contain "test")`,
    );
  }

  const adminUrl = new URL(testUrl.toString());
  adminUrl.pathname = '/postgres';
  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  await admin.query(
    `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
    [dbName],
  );
  await admin.query(`DROP DATABASE IF EXISTS "${dbName}"`);
  await admin.end();
}
