import fs from 'fs';
import path from 'path';
import { Client } from 'pg';
import dotenv from 'dotenv';

dotenv.config({ path: '.env' });

/**
 * Creates an isolated PostgreSQL test database and applies every migration in
 * prisma/migrations (in order) to a clean schema. Runs once per Jest invocation.
 */
export default async function globalSetup(): Promise<void> {
  const testDatabaseUrl = process.env.TEST_DATABASE_URL;
  if (!testDatabaseUrl) {
    throw new Error('TEST_DATABASE_URL is required to run the PostgreSQL test suite');
  }
  const testUrl = new URL(testDatabaseUrl);
  const dbName = testUrl.pathname.replace('/', '');
  if (!/^[a-z0-9_]+$/i.test(dbName) || !dbName.includes('test')) {
    throw new Error(
      `Refusing to run tests against database "${dbName}" (name must contain "test")`,
    );
  }

  const adminUrl = new URL(testUrl.toString());
  adminUrl.pathname = '/postgres';
  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
  if (exists.rowCount === 0) await admin.query(`CREATE DATABASE "${dbName}"`);
  await admin.end();

  const client = new Client({ connectionString: testUrl.toString() });
  await client.connect();
  await client.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  const migrationsDir = path.resolve(__dirname, '../../prisma/migrations');
  const folders = fs
    .readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  for (const folder of folders) {
    const sql = fs.readFileSync(path.join(migrationsDir, folder, 'migration.sql'), 'utf8');
    await client.query(sql);
  }
  await client.end();
}
