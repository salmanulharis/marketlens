import { calculateFacts, NO_FACTS } from './facts';
import { findFlags } from './flags';
import { compareCards } from './order';
import { buildSentence } from './sentence';
import { selectWindow } from './trading-window';
import type { Card, Stock } from './types';

export function buildCards(stocks: Stock[], date: string): Card[] {
  return stocks.map((stock) => buildCard(stock, date)).sort(compareCards);
}

function buildCard({ symbol, name, sector, records }: Stock, date: string): Card {
  const window = selectWindow(records, date);
  if (!window) {
    const status = 'NO_DATA';
    return {
      symbol,
      name,
      sector,
      status,
      tradingDays: null,
      facts: NO_FACTS,
      flags: [],
      sentence: null,
    };
  }

  const facts = calculateFacts(window);
  return {
    symbol,
    name,
    sector,
    status: window.lookback ? 'OK' : 'NOT_ENOUGH_HISTORY',
    tradingDays: window.recordCount,
    facts,
    flags: findFlags(window),
    sentence: buildSentence(symbol, facts),
  };
}
