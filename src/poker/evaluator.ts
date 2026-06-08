/**
 * 7-card poker hand evaluator.
 *
 * Evaluates the best 5-card poker hand out of 5, 6, or 7 cards by enumerating
 * all C(n,5) combinations and scoring each, keeping the maximum. With at most 7
 * cards that is 21 combinations per call, which is fast enough for the Monte
 * Carlo equity engine.
 */

import { type Card, type Rank, cardCode, cardId } from "../cards/card.js";

/** Hand categories ordered from worst (0) to best (8). */
export enum HandCategory {
  HIGH_CARD = 0,
  PAIR = 1,
  TWO_PAIR = 2,
  TRIPS = 3,
  STRAIGHT = 4,
  FLUSH = 5,
  FULL_HOUSE = 6,
  QUADS = 7,
  STRAIGHT_FLUSH = 8,
}

export interface HandValue {
  category: HandCategory;
  /**
   * A single integer where a strictly better hand always has a strictly higher
   * score and equal hands have equal scores. Category is packed in the high
   * digits and up to 5 ordered tiebreak ranks follow in base-15.
   */
  score: number;
  /** Ordered tiebreak ranks (meaning depends on category). */
  ranks: Rank[];
  /** Human-readable description, e.g. "Full House, Kings full of Threes". */
  label: string;
}

const RANK_NAME: Record<Rank, string> = {
  2: "Two",
  3: "Three",
  4: "Four",
  5: "Five",
  6: "Six",
  7: "Seven",
  8: "Eight",
  9: "Nine",
  10: "Ten",
  11: "Jack",
  12: "Queen",
  13: "King",
  14: "Ace",
};

const RANK_NAME_PLURAL: Record<Rank, string> = {
  2: "Twos",
  3: "Threes",
  4: "Fours",
  5: "Fives",
  6: "Sixes",
  7: "Sevens",
  8: "Eights",
  9: "Nines",
  10: "Tens",
  11: "Jacks",
  12: "Queens",
  13: "Kings",
  14: "Aces",
};

/**
 * Pack a category and up to 5 ordered tiebreak ranks into a single integer.
 * Each tiebreak rank fits in base 15 (ranks are 0..14). The category occupies
 * the highest place. Always uses exactly 5 tiebreak slots (zero-padded).
 */
function packScore(category: HandCategory, ranks: Rank[]): number {
  let score = category;
  for (let i = 0; i < 5; i++) {
    const r = ranks[i] ?? 0;
    score = score * 15 + r;
  }
  return score;
}

/** "Six to Ten" style range for a straight given its high card. */
function straightLabelRange(high: Rank): string {
  // The wheel (5-high straight) runs Ace-2-3-4-5, so its low card is the Ace.
  const low = high === 5 ? 14 : ((high - 4) as Rank);
  return `${RANK_NAME[low]} to ${RANK_NAME[high]}`;
}

function straightLabel(high: Rank): string {
  return `Straight, ${straightLabelRange(high)}`;
}

/** Score exactly 5 cards into a HandValue. */
function score5(cards: Card[]): HandValue {
  // Ranks descending.
  const ranks = cards.map((c) => c.rank).sort((a, b) => b - a) as Rank[];
  const suits = cards.map((c) => c.suit);
  const isFlush = suits.every((s) => s === suits[0]);

  // Count occurrences of each rank.
  const counts = new Map<Rank, number>();
  for (const r of ranks) {
    counts.set(r, (counts.get(r) ?? 0) + 1);
  }

  // Straight detection. Work on unique ranks descending.
  const uniqueDesc = [...new Set(ranks)].sort((a, b) => b - a) as Rank[];
  let straightHigh: Rank | null = null;
  if (uniqueDesc.length === 5) {
    if ((uniqueDesc[0]! - uniqueDesc[4]!) === 4) {
      straightHigh = uniqueDesc[0]!;
    } else if (
      // Wheel: A-2-3-4-5 -> high card is the Five.
      uniqueDesc[0] === 14 &&
      uniqueDesc[1] === 5 &&
      uniqueDesc[2] === 4 &&
      uniqueDesc[3] === 3 &&
      uniqueDesc[4] === 2
    ) {
      straightHigh = 5;
    }
  }

  // Straight flush.
  if (isFlush && straightHigh !== null) {
    return {
      category: HandCategory.STRAIGHT_FLUSH,
      score: packScore(HandCategory.STRAIGHT_FLUSH, [straightHigh]),
      ranks: [straightHigh],
      label:
        straightHigh === 14
          ? "Straight Flush, Royal Flush"
          : `Straight Flush, ${straightLabelRange(straightHigh)}`,
    };
  }

  // Group ranks by count, then by rank value. Sort by (count desc, rank desc).
  const groups = [...counts.entries()].sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return b[0] - a[0];
  });

  const countPattern = groups.map((g) => g[1]).join("");

  // Quads.
  if (countPattern.startsWith("4")) {
    const quad = groups[0]![0];
    const kicker = groups[1]![0];
    const tb = [quad, kicker];
    return {
      category: HandCategory.QUADS,
      score: packScore(HandCategory.QUADS, tb),
      ranks: tb,
      label: `Four of a Kind, ${RANK_NAME_PLURAL[quad]}`,
    };
  }

  // Full house.
  if (countPattern.startsWith("32")) {
    const trips = groups[0]![0];
    const pair = groups[1]![0];
    const tb = [trips, pair];
    return {
      category: HandCategory.FULL_HOUSE,
      score: packScore(HandCategory.FULL_HOUSE, tb),
      ranks: tb,
      label: `Full House, ${RANK_NAME_PLURAL[trips]} full of ${RANK_NAME_PLURAL[pair]}`,
    };
  }

  // Flush (not straight flush; that was handled above).
  if (isFlush) {
    const tb = ranks.slice(0, 5);
    return {
      category: HandCategory.FLUSH,
      score: packScore(HandCategory.FLUSH, tb),
      ranks: tb,
      label: `Flush, ${RANK_NAME[tb[0]!]} high`,
    };
  }

  // Straight.
  if (straightHigh !== null) {
    return {
      category: HandCategory.STRAIGHT,
      score: packScore(HandCategory.STRAIGHT, [straightHigh]),
      ranks: [straightHigh],
      label: straightLabel(straightHigh),
    };
  }

  // Trips.
  if (countPattern.startsWith("3")) {
    const trips = groups[0]![0];
    const kickers = groups.slice(1).map((g) => g[0]);
    const tb = [trips, ...kickers];
    return {
      category: HandCategory.TRIPS,
      score: packScore(HandCategory.TRIPS, tb),
      ranks: tb,
      label: `Three of a Kind, ${RANK_NAME_PLURAL[trips]}`,
    };
  }

  // Two pair.
  if (countPattern.startsWith("22")) {
    const highPair = groups[0]![0];
    const lowPair = groups[1]![0];
    const kicker = groups[2]![0];
    const tb = [highPair, lowPair, kicker];
    return {
      category: HandCategory.TWO_PAIR,
      score: packScore(HandCategory.TWO_PAIR, tb),
      ranks: tb,
      label: `Two Pair, ${RANK_NAME_PLURAL[highPair]} and ${RANK_NAME_PLURAL[lowPair]}`,
    };
  }

  // One pair.
  if (countPattern.startsWith("2")) {
    const pair = groups[0]![0];
    const kickers = groups.slice(1).map((g) => g[0]);
    const tb = [pair, ...kickers];
    return {
      category: HandCategory.PAIR,
      score: packScore(HandCategory.PAIR, tb),
      ranks: tb,
      label: `Pair of ${RANK_NAME_PLURAL[pair]}`,
    };
  }

  // High card.
  const tb = ranks.slice(0, 5);
  return {
    category: HandCategory.HIGH_CARD,
    score: packScore(HandCategory.HIGH_CARD, tb),
    ranks: tb,
    label: `High Card, ${RANK_NAME[tb[0]!]}`,
  };
}

/** Generate all k-combinations of indices [0..n). */
function combinations(n: number, k: number): number[][] {
  const result: number[][] = [];
  const combo: number[] = [];
  function recurse(start: number): void {
    if (combo.length === k) {
      result.push(combo.slice());
      return;
    }
    for (let i = start; i < n; i++) {
      combo.push(i);
      recurse(i + 1);
      combo.pop();
    }
  }
  recurse(0);
  return result;
}

/**
 * Evaluate the best 5-card hand out of 5–7 cards.
 * Throws if fewer than 5 cards or if duplicate cards are present.
 */
export function evaluate(cards: Card[]): HandValue {
  if (cards.length < 5) {
    throw new Error(`evaluate: need at least 5 cards, got ${cards.length}.`);
  }
  const seen = new Set<number>();
  for (const c of cards) {
    const id = cardId(c);
    if (seen.has(id)) {
      throw new Error(`evaluate: duplicate card ${cardCode(c)}.`);
    }
    seen.add(id);
  }

  if (cards.length === 5) {
    return score5(cards);
  }

  let best: HandValue | null = null;
  for (const idx of combinations(cards.length, 5)) {
    const hand = idx.map((i) => cards[i]!);
    const value = score5(hand);
    if (best === null || value.score > best.score) {
      best = value;
    }
  }
  return best!;
}

/** Compare two hand values. Negative if a < b, 0 if equal, positive if a > b. */
export function compareHands(a: HandValue, b: HandValue): number {
  return a.score - b.score;
}
