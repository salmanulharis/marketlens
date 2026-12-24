/** Response types of the MarketLens API. Numbers arrive as text, already rounded for display. */

export interface Instrument {
  symbol: string;
  name: string;
  sector: string;
}

export type FlagLevel = 'CRITICAL' | 'CAUTION' | 'INFO';

export interface Flag {
  code: string;
  label: string;
  level: FlagLevel;
}

export interface Facts {
  close: string | null;
  dayChangePercent: string | null;
  volumeRatio: string | null;
  high20: string | null;
  low20: string | null;
}

export interface BriefCard extends Instrument {
  status: 'OK' | 'NOT_ENOUGH_HISTORY' | 'NO_DATA';
  statusMessage: string | null;
  tradingDays: number | null;
  facts: Facts;
  /** Highest level first. */
  flags: Flag[];
  sentence: string | null;
}

export interface Brief {
  date: string;
  cards: BriefCard[];
}

export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function getBrief(date: string | null, signal: AbortSignal): Promise<Brief> {
  return request<Brief>(date ? `/brief?date=${date}` : '/brief', { signal });
}

export function getInstruments(signal: AbortSignal): Promise<Instrument[]> {
  return request<Instrument[]>('/instruments', { signal });
}

export function getWatchlist(signal: AbortSignal): Promise<Instrument[]> {
  return request<Instrument[]>('/watchlist', { signal });
}

export async function addToWatchlist(symbol: string): Promise<void> {
  await request('/watchlist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ symbol }),
  });
}

export async function removeFromWatchlist(symbol: string): Promise<void> {
  await request(`/watchlist/${symbol}`, { method: 'DELETE' });
}

const TIMEOUT_MS = 30_000;

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  let response: Response;
  try {
    response = await fetch(`/api${path}`, { ...options, signal });
  } catch {
    throw new ApiError('UNREACHABLE', 'MarketLens could not be reached. Check your connection.');
  }
  if (!response.ok) throw await toApiError(response);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

async function toApiError(response: Response): Promise<ApiError> {
  // When the API itself is down, the error comes from the web host and has another format.
  const body: unknown = await response.json().catch(() => null);
  if (isErrorBody(body) && response.status < 500) return new ApiError(body.code, body.message);
  return new ApiError('SERVER_ERROR', 'MarketLens is not responding right now.');
}

function isErrorBody(body: unknown): body is { code: string; message: string } {
  return (
    typeof body === 'object' &&
    body !== null &&
    'code' in body &&
    typeof body.code === 'string' &&
    'message' in body &&
    typeof body.message === 'string'
  );
}
