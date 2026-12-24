import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { Client } from 'pg';

const SERVER_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://marketlens:marketlens@127.0.0.1:5433/marketlens';

const API_ROOT = path.join(__dirname, '..');
const REPOSITORY_ROOT = path.join(API_ROOT, '../..');
const VENV_PYTHON = process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python';
const PYTHON = process.env.PYTHON ?? path.join(REPOSITORY_ROOT, 'importer/.venv', VENV_PYTHON);

/** Creates a new, migrated database, so development data is never touched. Returns its URL. */
export async function createTestDatabase(): Promise<string> {
  const url = new URL(SERVER_URL);
  url.pathname = `test_api_${randomUUID().replaceAll('-', '')}`;
  await runOnServer(`CREATE DATABASE ${databaseName(url.href)}`);

  const migrate = path.join(API_ROOT, 'node_modules/node-pg-migrate/bin/node-pg-migrate.js');
  run(process.execPath, [migrate, '--migrations-dir=migrations', 'up'], url.href, API_ROOT);
  return url.href;
}

export async function dropTestDatabase(url: string): Promise<void> {
  const name = databaseName(url);
  if (!name.startsWith('test_api_')) throw new Error(`Refusing to drop ${name}`);
  await runOnServer(`DROP DATABASE ${name} WITH (FORCE)`);
}

/** Uses the real importer, so these tests cover the path from CSV to API. */
export function importSampleData(databaseUrl: string): void {
  const csv = path.join(REPOSITORY_ROOT, 'data/mini_morning_brief_sample_data.csv');
  const importer = path.join(REPOSITORY_ROOT, 'importer');
  run(PYTHON, ['-m', 'marketlens_importer', csv], databaseUrl, importer);
}

function databaseName(url: string): string {
  return new URL(url).pathname.slice(1);
}

function run(command: string, args: string[], databaseUrl: string, cwd: string): void {
  const env = { ...process.env, DATABASE_URL: databaseUrl };
  execFileSync(command, args, { cwd, env, stdio: 'pipe' });
}

async function runOnServer(statement: string): Promise<void> {
  const client = new Client({ connectionString: SERVER_URL });
  await client.connect();
  try {
    await client.query(statement);
  } finally {
    await client.end();
  }
}
