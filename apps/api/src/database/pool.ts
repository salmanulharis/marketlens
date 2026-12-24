import { Pool, types } from 'pg';

// By default pg turns DATE into a JS Date at local midnight, which can shift the day.
types.setTypeParser(types.builtins.DATE, (value) => value);

export function createPool(connectionString: string, onIdleError: (error: Error) => void): Pool {
  const pool = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  });
  // Without a listener, a dropped idle connection (e.g. Neon going to sleep) crashes the process.
  pool.on('error', onIdleError);
  return pool;
}
