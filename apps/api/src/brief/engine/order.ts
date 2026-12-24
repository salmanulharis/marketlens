import type { Card, FlagLevel } from './types';

const LEVEL_RANK: Record<FlagLevel, number> = { CRITICAL: 3, CAUTION: 2, INFO: 1 };

/** Highest flag level, then largest move in either direction, then symbol A to Z. */
export function compareCards(a: Card, b: Card): number {
  return highestRank(b) - highestRank(a) || compareMoves(a, b) || (a.symbol < b.symbol ? -1 : 1);
}

function highestRank(card: Card): number {
  return Math.max(0, ...card.flags.map((flag) => LEVEL_RANK[flag.level]));
}

function compareMoves(a: Card, b: Card): number {
  const moveA = a.facts.dayChangePercent?.abs();
  const moveB = b.facts.dayChangePercent?.abs();
  if (moveA && moveB) return moveB.comparedTo(moveA);
  return Number(Boolean(moveB)) - Number(Boolean(moveA));
}
