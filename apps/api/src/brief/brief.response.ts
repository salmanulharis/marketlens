import type { Decimal } from './engine/decimal';
import { toDisplay } from './engine/display';
import { LARGE_MOVE_PERCENT, NOTABLE_MOVE_PERCENT, VOLUME_SPIKE_RATIO } from './engine/flags';
import type { Card, CardStatus, Flag } from './engine/types';

export interface CardResponse {
  symbol: string;
  name: string;
  sector: string;
  status: CardStatus;
  /** Text to show in place of the missing facts; null when nothing is missing. */
  statusMessage: string | null;
  /** Trading days available up to the date, counted to 21; null when there is no data. */
  tradingDays: number | null;
  /** Rounded to 2 decimals, or more where 2 would be misleading (see toDisplay). */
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
      close: format(facts.close),
      dayChangePercent: format(facts.dayChangePercent, [NOTABLE_MOVE_PERCENT, LARGE_MOVE_PERCENT]),
      volumeRatio: format(facts.volumeRatio, [VOLUME_SPIKE_RATIO]),
      high20: format(facts.high20),
      low20: format(facts.low20),
    },
  };
}

function format(value: Decimal | null, limits?: number[]): string | null {
  return value && toDisplay(value, 2, limits);
}
