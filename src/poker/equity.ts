/**
 * Monte Carlo equity calculation for Texas Hold'em.
 *
 * Estimates hero's expected share of the pot against one or more opponents by
 * repeatedly dealing out the remaining cards at random and evaluating showdowns.
 */

import {
  type Card,
  cardCode,
  cardId,
  makeDeck,
  shuffle,
} from "../cards/card.js";
import { evaluate } from "./evaluator.js";

export interface EquityResult {
  /** Hero's expected share of the pot in [0,1]: (win + tie-share) / iterations. */
  equity: number;
  /** Number of iterations where hero won outright. */
  win: number;
  /** Number of iterations where hero tied (shared the pot). */
  tie: number;
  /** Number of iterations where hero lost. */
  lose: number;
  iterations: number;
}

export interface EquityOptions {
  /** Hero's exactly-2 hole cards. */
  hero: Card[];
  /** 0–5 known community cards. */
  board?: Card[];
  /**
   * Opponents with (partially) known hands. Each entry is a 2-card hand or
   * `null` for a random hand. Takes precedence over `opponents`.
   */
  villains?: (Card[] | null)[];
  /** Number of fully-random opponents (used when `villains` is not given). */
  opponents?: number;
  /** Number of Monte Carlo iterations (default 10000). */
  iterations?: number;
  /** RNG in [0,1); defaults to Math.random for production randomness. */
  rng?: () => number;
}

/** Validate that all provided cards are unique; throw with a helpful message. */
function assertNoDuplicates(cards: Card[]): void {
  const seen = new Set<number>();
  for (const c of cards) {
    const id = cardId(c);
    if (seen.has(id)) {
      throw new Error(`equity: duplicate/overlapping card ${cardCode(c)}.`);
    }
    seen.add(id);
  }
}

export function equity(opts: EquityOptions): EquityResult {
  const {
    hero,
    board = [],
    iterations = 10000,
    rng = Math.random,
  } = opts;

  if (hero.length !== 2) {
    throw new Error(`equity: hero must have exactly 2 cards, got ${hero.length}.`);
  }
  if (board.length > 5) {
    throw new Error(`equity: board must have 0–5 cards, got ${board.length}.`);
  }

  // Resolve the villain specification.
  let villains: (Card[] | null)[];
  if (opts.villains !== undefined) {
    villains = opts.villains;
  } else {
    const count = opts.opponents ?? 1;
    villains = new Array<Card[] | null>(count).fill(null);
  }
  if (villains.length < 1) {
    throw new Error("equity: need at least one opponent.");
  }
  for (const v of villains) {
    if (v !== null && v.length !== 2) {
      throw new Error("equity: each specified villain must have exactly 2 cards.");
    }
  }

  // Collect all known cards and validate uniqueness across everything.
  const known: Card[] = [...hero, ...board];
  for (const v of villains) {
    if (v !== null) known.push(...v);
  }
  assertNoDuplicates(known);

  // Build the pool of unknown cards (full deck minus known).
  const knownIds = new Set(known.map(cardId));
  const pool = makeDeck().filter((c) => !knownIds.has(cardId(c)));

  const boardNeeded = 5 - board.length;

  let win = 0;
  let tie = 0;
  let lose = 0;
  let equitySum = 0;

  for (let iter = 0; iter < iterations; iter++) {
    const drawn = shuffle(pool, rng);
    let cursor = 0;

    // Deal hole cards to random villains.
    const villainHands: Card[][] = [];
    for (const v of villains) {
      if (v === null) {
        villainHands.push([drawn[cursor++]!, drawn[cursor++]!]);
      } else {
        villainHands.push(v);
      }
    }

    // Complete the board.
    const fullBoard = board.slice();
    for (let i = 0; i < boardNeeded; i++) {
      fullBoard.push(drawn[cursor++]!);
    }

    const heroScore = evaluate([...hero, ...fullBoard]).score;
    let bestVillain = -1;
    for (const vh of villainHands) {
      const s = evaluate([...vh, ...fullBoard]).score;
      if (s > bestVillain) bestVillain = s;
    }

    if (heroScore > bestVillain) {
      win++;
      equitySum += 1;
    } else if (heroScore < bestVillain) {
      lose++;
    } else {
      // Tie: count how many players (including hero) share the top score.
      let sharers = 1; // hero
      for (const vh of villainHands) {
        const s = evaluate([...vh, ...fullBoard]).score;
        if (s === heroScore) sharers++;
      }
      tie++;
      equitySum += 1 / sharers;
    }
  }

  return {
    equity: equitySum / iterations,
    win,
    tie,
    lose,
    iterations,
  };
}

export interface RangeEquityOptions {
  /** Hero's exactly-2 hole cards. */
  hero: Card[];
  /** 0–5 known community cards. */
  board?: Card[];
  /**
   * The villain's range as a list of concrete 2-card combos. Each iteration
   * draws one combo uniformly at random, so hero's returned equity is averaged
   * across the whole range — the realistic "I put them on X" calculation.
   * Combos must not collide with hero or board (see `rangeCombos`).
   */
  range: Card[][];
  /** Number of Monte Carlo iterations (default 10000). */
  iterations?: number;
  /** RNG in [0,1); defaults to Math.random. */
  rng?: () => number;
}

/**
 * Hero's equity against a *range* of villain hands. For each iteration a single
 * villain combo is sampled from `range`, the board is completed at random, and
 * the showdown scored — so the result reflects how hero fares across every hand
 * the villain could hold, not one fixed hand.
 */
export function equityVsRange(opts: RangeEquityOptions): EquityResult {
  const { hero, board = [], range, iterations = 10000, rng = Math.random } = opts;

  if (hero.length !== 2) {
    throw new Error(`equityVsRange: hero must have exactly 2 cards, got ${hero.length}.`);
  }
  if (board.length > 5) {
    throw new Error(`equityVsRange: board must have 0–5 cards, got ${board.length}.`);
  }
  if (range.length === 0) {
    throw new Error("equityVsRange: range must contain at least one combo.");
  }

  const boardNeeded = 5 - board.length;
  const heroBoardIds = new Set([...hero, ...board].map(cardId));
  const baseDeck = makeDeck();

  let win = 0;
  let tie = 0;
  let lose = 0;
  let equitySum = 0;

  for (let iter = 0; iter < iterations; iter++) {
    const villain = range[Math.floor(rng() * range.length)]!;
    const villainIds = new Set(villain.map(cardId));

    // Pool excludes hero, board, and this iteration's villain combo.
    const pool = baseDeck.filter(
      (c) => !heroBoardIds.has(cardId(c)) && !villainIds.has(cardId(c)),
    );
    const drawn = shuffle(pool, rng);

    const fullBoard = board.slice();
    for (let i = 0; i < boardNeeded; i++) {
      fullBoard.push(drawn[i]!);
    }

    const heroScore = evaluate([...hero, ...fullBoard]).score;
    const villainScore = evaluate([...villain, ...fullBoard]).score;

    if (heroScore > villainScore) {
      win++;
      equitySum += 1;
    } else if (heroScore < villainScore) {
      lose++;
    } else {
      tie++;
      equitySum += 0.5;
    }
  }

  return { equity: equitySum / iterations, win, tie, lose, iterations };
}
