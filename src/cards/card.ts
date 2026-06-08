/**
 * Core card primitives for the poker trainer.
 *
 * A rank is stored as a number 2..14 (where J=11, Q=12, K=13, A=14) so that
 * comparisons and hand evaluation are plain integer math. A suit is one of the
 * four lowercase letters. Cards are immutable plain objects.
 */

export type Suit = "c" | "d" | "h" | "s";

/** Numeric rank: 2..10 are themselves, J=11, Q=12, K=13, A=14. */
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export interface Card {
  readonly rank: Rank;
  readonly suit: Suit;
}

export const SUITS: readonly Suit[] = ["c", "d", "h", "s"];
export const RANKS: readonly Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

const RANK_TO_CHAR: Record<Rank, string> = {
  2: "2",
  3: "3",
  4: "4",
  5: "5",
  6: "6",
  7: "7",
  8: "8",
  9: "9",
  10: "T",
  11: "J",
  12: "Q",
  13: "K",
  14: "A",
};

const CHAR_TO_RANK: Record<string, Rank> = {
  "2": 2,
  "3": 3,
  "4": 4,
  "5": 5,
  "6": 6,
  "7": 7,
  "8": 8,
  "9": 9,
  T: 10,
  J: 11,
  Q: 12,
  K: 13,
  A: 14,
};

const SUIT_SYMBOL: Record<Suit, string> = {
  c: "♣",
  d: "♦",
  h: "♥",
  s: "♠",
};

/** Build a card from a 2-char code like "As", "Td", "9c". Case-insensitive rank, lowercase suit. */
export function parseCard(code: string): Card {
  const trimmed = code.trim();
  if (trimmed.length !== 2) {
    throw new Error(`Invalid card code "${code}": expected 2 characters like "As".`);
  }
  const rankChar = trimmed[0]!.toUpperCase();
  const suitChar = trimmed[1]!.toLowerCase();
  const rank = CHAR_TO_RANK[rankChar];
  if (rank === undefined) {
    throw new Error(`Invalid rank "${trimmed[0]}" in card "${code}".`);
  }
  if (!SUITS.includes(suitChar as Suit)) {
    throw new Error(`Invalid suit "${trimmed[1]}" in card "${code}".`);
  }
  return { rank, suit: suitChar as Suit };
}

/** Parse a whitespace-separated list of cards, e.g. "As Kd 7h". */
export function parseCards(codes: string): Card[] {
  return codes
    .trim()
    .split(/\s+/)
    .filter((c) => c.length > 0)
    .map(parseCard);
}

/** Render a card as its 2-char code, e.g. "As". */
export function cardCode(card: Card): string {
  return `${RANK_TO_CHAR[card.rank]}${card.suit}`;
}

/** Render a card with a unicode suit symbol, e.g. "A♠". */
export function cardLabel(card: Card): string {
  return `${RANK_TO_CHAR[card.rank]}${SUIT_SYMBOL[card.suit]}`;
}

/** Stable unique integer id 0..51 for a card (rank-major), handy for sets and dedupe. */
export function cardId(card: Card): number {
  return (card.rank - 2) * 4 + SUITS.indexOf(card.suit);
}

/** A fresh, ordered 52-card deck. */
export function makeDeck(): Card[] {
  const deck: Card[] = [];
  for (const rank of RANKS) {
    for (const suit of SUITS) {
      deck.push({ rank, suit });
    }
  }
  return deck;
}

/**
 * Deterministic, seedable PRNG (mulberry32). Returns a function producing
 * floats in [0, 1). Using a seedable RNG keeps drills reproducible and tests
 * stable.
 */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return function next(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Returns a new shuffled copy of `cards` using a Fisher–Yates shuffle. */
export function shuffle<T>(cards: readonly T[], rng: () => number = Math.random): T[] {
  const out = cards.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i]!;
    out[i] = out[j]!;
    out[j] = tmp;
  }
  return out;
}
