export interface Env {
  DATABASE_URL: string;
  PORT: number;
}

const DEFAULT_PORT = 3001;

export function validateEnv(raw: Record<string, unknown>): Env {
  return {
    DATABASE_URL: parseDatabaseUrl(raw.DATABASE_URL),
    PORT: parsePort(raw.PORT),
  };
}

// Error messages must not include the value: a database URL contains a password.
function parseDatabaseUrl(value: unknown): string {
  const url = typeof value === 'string' ? URL.parse(value) : null;
  if (!url?.hostname || !['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw new Error('DATABASE_URL must be a postgresql:// connection URL');
  }
  return url.href;
}

function parsePort(value: unknown): number {
  if (value === undefined || value === '') return DEFAULT_PORT;
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be a whole number from 1 to 65535');
  }
  return port;
}
