import { createTestDatabase } from './test-database';

// Runs before any test file is loaded, because AppModule reads DATABASE_URL on import.
export default async function globalSetup(): Promise<void> {
  process.env.DATABASE_URL = await createTestDatabase();
}
