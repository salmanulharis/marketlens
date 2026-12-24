import type { Decimal } from './engine/decimal';
import type { Card, CardStatus, Flag } from './engine/types';

export interface CardResponse {
  symbol: string;
  name: string;
  sector: string;
  status: CardStatus;
  /** Text to show in place of the missing facts; null when nothing is missing. */
  statusMessage: string | null;
  /** Rounded to 2 decimals for display. */
  facts: Record<keyof Card['facts'], string | null>;
  flags: Flag[];
  sentence: string | null;
}

export interface BriefResponse {
  date: string;
  cards: CardResponse[];
}

const STATUS_MESSAGES: Record<CardStatus, string | null> = {
  OK: null,
  NOT_ENOUGH_HISTORY: 'Not enough history',
  NO_DATA: 'No data for this date',
};

export function toBriefResponse(date: string, cards: Card[]): BriefResponse {
  return { date, cards: cards.map(toCardResponse) };
}

function toCardResponse({ facts, ...card }: Card): CardResponse {
  return {
    ...card,
    statusMessage: STATUS_MESSAGES[card.status],
    facts: {
      close: toDisplay(facts.close),
      dayChangePercent: toDisplay(facts.dayChangePercent),
      volumeRatio: toDisplay(facts.volumeRatio),
      high20: toDisplay(facts.high20),
      low20: toDisplay(facts.low20),
    },
  };
}

function toDisplay(value: Decimal | null): string | null {
  if (!value) return null;
  const text = value.toFixed(2);
  return text === '-0.00' ? '0.00' : text;
}
