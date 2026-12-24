import AxeBuilder from '@axe-core/playwright';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import type { Brief, Instrument } from '../lib/api';
import { formatChange, formatRupees } from '../lib/format';

const WIDTHS = [320, 375, 768, 1024, 1440];

let originalWatchlist: string[] = [];
let problems: string[] = [];

async function getSymbols(request: APIRequestContext, path: string): Promise<string[]> {
  const items = (await (await request.get(path)).json()) as Instrument[];
  return items.map((item) => item.symbol);
}

async function setWatchlist(request: APIRequestContext, symbols: string[]): Promise<void> {
  const current = await getSymbols(request, '/api/watchlist');
  const extra = current.filter((symbol) => !symbols.includes(symbol));
  const missing = symbols.filter((symbol) => !current.includes(symbol));
  await Promise.all([
    ...extra.map((symbol) => request.delete(`/api/watchlist/${symbol}`)),
    ...missing.map((symbol) => request.post('/api/watchlist', { data: { symbol } })),
  ]);
}

async function expectNoOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
}

const cards = (page: Page) => page.getByRole('article');
// Inside main, because Next.js has a hidden alert of its own for page changes.
const alert = (page: Page) => page.getByRole('main').getByRole('alert');

test.beforeAll(async ({ request }) => {
  originalWatchlist = await getSymbols(request, '/api/watchlist');
});

test.afterAll(({ request }) => setWatchlist(request, originalWatchlist));

test.beforeEach(async ({ page, request }) => {
  await setWatchlist(request, await getSymbols(request, '/api/instruments'));
  problems = [];
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(error.message));
});

test('the latest brief shows exactly what the API returns, in the same order', async ({
  page,
  request,
}) => {
  const brief = (await (await request.get('/api/brief')).json()) as Brief;
  await page.goto('/');

  await expect(page.getByText('Data as of 17 Dec 2026 · 8 stocks')).toBeVisible();
  await expect(cards(page).getByRole('heading')).toHaveText(brief.cards.map((c) => c.symbol));
  for (const [index, card] of brief.cards.entries()) {
    const article = cards(page).nth(index);
    const { close, dayChangePercent, volumeRatio, high20, low20 } = card.facts;
    await expect(article).toContainText(`${card.name} · ${card.sector}`);
    await expect(article).toContainText(card.sentence!);
    await expect(article).toContainText(formatRupees(close!));
    await expect(article).toContainText(formatChange(dayChangePercent!).text);
    await expect(article.getByRole('definition')).toHaveText([
      volumeRatio ? `${volumeRatio}×` : '—Not available',
      high20 ? formatRupees(high20) : '—Not available',
      low20 ? formatRupees(low20) : '—Not available',
    ]);
    await expect(article.getByRole('listitem')).toHaveText(
      card.flags.map((flag) => new RegExp(`${flag.level}: ${flag.label}$`, 'i')),
    );
  }
  await expect(page.getByLabel('Stocks by highest flag level')).toHaveText(
    '2 Critical1 Caution0 Info5 without flags',
  );
  const partial = cards(page).filter({ hasText: 'HORIZONAUTO' });
  await expect(partial).toContainText('Not enough history15 of the 21 trading days needed.');
  expect(problems).toEqual([]);
});

for (const width of WIDTHS) {
  test(`both pages fit and are accessible at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(cards(page)).toHaveCount(8);
    await expectNoOverflow(page);
    const tops = await cards(page).evaluateAll((all) =>
      all.map((card) => card.getBoundingClientRect().top),
    );
    const cardsPerRow = tops.filter((top) => top === tops[0]).length;
    expect(cardsPerRow).toBe(width >= 1024 ? 3 : width >= 768 ? 2 : 1);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    await page.getByRole('link', { name: 'Watchlist', exact: true }).click();
    await expect(page.getByRole('button', { name: /^Remove / })).toHaveCount(8);
    await expectNoOverflow(page);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(problems).toEqual([]);
  });
}

test('an earlier date can be chosen and left again', async ({ page }) => {
  await page.goto('/');
  const date = page.getByLabel('Date');
  await expect(date).toHaveValue('2026-12-17');

  await date.fill('2026-12-04');
  await expect(page.getByText('Data as of 4 Dec 2026')).toBeVisible();
  await expect(date).toBeFocused();
  const missing = cards(page).filter({ hasText: 'GANGAPHARMA' });
  await expect(missing).toContainText('No data for this date');
  await expect(missing).toContainText('GANGAPHARMA has no trading record for 4 Dec 2026.');
  await expect(missing).not.toContainText('₹');

  await page.getByRole('button', { name: 'Latest', exact: true }).click();
  await expect(page.getByText('Data as of 17 Dec 2026')).toBeVisible();
  await expect(date).toHaveValue('2026-12-17');
});

test('typing a date with the keyboard only asks for complete years', async ({ page }) => {
  await page.goto('/');
  await expect(cards(page)).toHaveCount(8);
  const requested: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('date=')) requested.push(request.url().split('date=')[1]!);
  });
  await page.getByLabel('Date').focus();
  // The year is the third part in both day-first and month-first locales.
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.type('2025', { delay: 50 });
  await expect(alert(page)).toContainText('No market data for 17 Dec 2025');
  expect(requested).toEqual(['2025-12-17']);
});

test('a move just below a flag limit is not rounded up to it', async ({ page }) => {
  await page.goto('/');
  await expect(cards(page)).toHaveCount(8);
  await page.getByLabel('Date').fill('2026-11-16');
  const card = cards(page).filter({ hasText: 'EVERGREENFMCG' });
  await expect(card).toContainText('+1.998%');
  await expect(card).toContainText('up 1.998%');
  await expect(card.getByRole('listitem')).toHaveCount(0);
});

test('a date without market data is explained', async ({ page }) => {
  await page.goto('/');
  await expect(cards(page)).toHaveCount(8);
  await page.getByLabel('Date').fill('2026-10-02');
  await expect(alert(page)).toContainText('No market data for 2 Oct 2026');
  await expect(cards(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Show the latest brief' }).click();
  await expect(cards(page)).toHaveCount(8);
});

test('a slow answer never appears under a newer date', async ({ page }) => {
  await page.route('**/api/brief?date=2026-12-10', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_000));
    await route.continue().catch(() => undefined);
  });
  await page.goto('/');
  await expect(cards(page)).toHaveCount(8);

  await page.getByLabel('Date').fill('2026-12-10');
  await expect(page.getByRole('status')).toHaveText('Loading the brief');
  await expect(cards(page)).toHaveCount(0);
  await page.getByLabel('Date').fill('2026-12-11');
  await expect(page.getByText('Data as of 11 Dec 2026')).toBeVisible();
  await page.waitForTimeout(1_300);
  await expect(page.getByText('Data as of 11 Dec 2026')).toBeVisible();
});

test('a failed brief can be retried', async ({ page }) => {
  await page.route('**/api/brief', (route) => route.fulfill({ status: 500, body: 'oops' }));
  await page.goto('/');
  await expect(alert(page)).toContainText('MarketLens is not responding right now.');
  await expect(cards(page)).toHaveCount(0);
  await page.unroute('**/api/brief');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(cards(page)).toHaveCount(8);
});

test('the watchlist can be emptied and filled with the keyboard, and is saved', async ({
  page,
  request,
}) => {
  await setWatchlist(request, ['FALCONIT']);
  await page.goto('/watchlist');
  await page.getByRole('button', { name: 'Remove FALCONIT' }).focus();
  await page.keyboard.press('Enter');
  const add = page.getByRole('button', { name: 'Add FALCONIT' });
  await expect(add).toBeFocused();
  await expect(page.getByText('Watching 0 of 8')).toBeVisible();

  await page.getByRole('link', { name: 'Brief', exact: true }).click();
  await expect(page.getByText('Your watchlist is empty')).toBeVisible();
  await expect(cards(page)).toHaveCount(0);
  await page.getByRole('link', { name: 'Add stocks' }).click();

  await page.getByLabel('Search by symbol or company name').fill('infotech');
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await add.click();
  await expect(page.getByRole('button', { name: 'Remove FALCONIT' })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Watching 1 of 8')).toBeVisible();
  await page.goto('/');
  await expect(cards(page).getByRole('heading')).toHaveText(['FALCONIT']);
  expect(problems).toEqual([]);
});

test('watchlist changes cope with other visitors and lost connections', async ({
  page,
  request,
}) => {
  await setWatchlist(request, ['ALPHAENG']);
  await page.goto('/watchlist');
  await expect(page.getByText('Watching 1 of 8')).toBeVisible();

  // Another visitor makes both changes first.
  await request.post('/api/watchlist', { data: { symbol: 'FALCONIT' } });
  await request.delete('/api/watchlist/ALPHAENG');
  await page.getByRole('button', { name: 'Add FALCONIT' }).click();
  await page.getByRole('button', { name: 'Remove ALPHAENG' }).click();
  await expect(page.getByRole('button', { name: 'Remove FALCONIT' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add ALPHAENG' })).toBeVisible();

  await page.route('**/api/watchlist', (route) => route.abort());
  await page.getByRole('button', { name: 'Add DELTAPOWER' }).click();
  await expect(alert(page)).toContainText('Not saved. MarketLens could not be reached');
  await expect(page.getByRole('button', { name: 'Add DELTAPOWER' })).toBeVisible();

  await page.unroute('**/api/watchlist');
  let posts = 0;
  await page.route('**/api/watchlist', async (route) => {
    posts += 1;
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.continue();
  });
  await page.getByRole('button', { name: 'Add DELTAPOWER' }).dblclick();
  await expect(page.getByRole('button', { name: 'Remove DELTAPOWER' })).toBeVisible();
  expect(posts).toBe(1);
});
