/**
 * Postflop villain ranges.
 *
 * Real opponents don't show you their cards — you put them on a *range* of
 * plausible holdings and reason against that. This module turns a board plus a
 * named archetype ("top pair or better", "draws", "air", …) into the concrete
 * set of 2-card combos that qualify, so the equity engine can average across
 * them. It's the realistic replacement for "villain shows Ax Ky".
 *
 * Classification is intentionally lightweight (no solver): a combo is judged by
 * the made hand it has *now* (using the evaluator) plus simple flush/straight
 * draw detection, both relative to the current board.
 */

import { type Card, type Rank, RANKS, cardId, makeDeck } from "../cards/card.js";
import { HandCategory, evaluate } from "./evaluator.js";

/** What a single villain combo "is" on the current board. */
export interface ComboClass {
  /** Top pair or better (top pair, overpair, two pair, set, straight, flush, …). */
  value: boolean;
  /** A pair that isn't top pair / overpair (second pair, underpair, weak pair). */
  weakPair: boolean;
  /** Flush draw the combo contributes to (4 to a flush, not already a flush). */
  flushDraw: boolean;
  /** Straight draw the combo contributes to (open-ender or gutshot). */
  straightDraw: boolean;
  /** Number of ranks that complete a straight (8-out OESD ⇒ 2, gutshot ⇒ 1). */
  straightOuts: number;
  /** Neither a pair nor a real draw: pure air / overcards. */
  air: boolean;
}

/** A named villain range archetype, as a board-relative filter. */
export interface RangeArchetype {
  id: string;
  /** Short label shown to the player, e.g. "top pair or better". */
  label: string;
  /** Keep a combo iff this returns true for its classification. */
  keep(c: ComboClass): boolean;
}

/** Does this set of ranks contain a 5-in-a-row straight (ace plays high and low)? */
function hasStraight(ranks: Set<Rank>): boolean {
  // Ace low: treat a present Ace as also a "1".
  const present = new Set<number>(ranks);
  if (present.has(14)) present.add(1);
  for (let high = 14; high >= 5; high--) {
    let run = true;
    for (let r = high; r > high - 5; r--) {
      if (!present.has(r)) {
        run = false;
        break;
      }
    }
    if (run) return true;
  }
  return false;
}

/** Ranks that, if added, would complete a straight not already present. */
function straightCompleters(ranks: Iterable<Rank>): Set<Rank> {
  const base = new Set<Rank>(ranks);
  const completers = new Set<Rank>();
  if (hasStraight(base)) return completers; // already a straight, not a draw
  for (const r of RANKS) {
    if (base.has(r)) continue;
    const test = new Set<Rank>(base);
    test.add(r);
    if (hasStraight(test)) completers.add(r);
  }
  return completers;
}

/** Classify one villain combo against the board (3 or 4 community cards). */
export function classifyCombo(combo: Card[], board: Card[]): ComboClass {
  const all = [...combo, ...board];
  const made = evaluate(all);
  const topBoard = Math.max(...board.map((c) => c.rank)) as Rank;

  // Pair structure from the combo's own cards.
  const pocketPair = combo[0]!.rank === combo[1]!.rank;
  const overpair = pocketPair && combo[0]!.rank > topBoard;
  const boardRanks = new Set(board.map((c) => c.rank));
  const topPair = combo.some((c) => c.rank === topBoard) && boardRanks.has(topBoard);
  const pairsBoard = combo.some((c) => boardRanks.has(c.rank));

  // "Value" = top pair or better. Two pair / set / straight / flush etc. all
  // land at TWO_PAIR or above in the evaluator; below that we only count true
  // top pairs and overpairs.
  const value =
    made.category >= HandCategory.TWO_PAIR || overpair || topPair;
  const weakPair = !value && (pairsBoard || pocketPair);

  // Flush draw: a suit with exactly 4 cards that the combo contributes to, and
  // the hand isn't already a flush.
  const suitCount = new Map<string, { total: number; fromCombo: number }>();
  for (const c of all) {
    const e = suitCount.get(c.suit) ?? { total: 0, fromCombo: 0 };
    e.total += 1;
    suitCount.set(c.suit, e);
  }
  for (const c of combo) {
    suitCount.get(c.suit)!.fromCombo += 1;
  }
  let flushDraw = false;
  for (const { total, fromCombo } of suitCount.values()) {
    if (total === 4 && fromCombo >= 1) flushDraw = true;
  }

  // Straight draw: completers exist for combo+board but not for the board alone
  // (so it's the combo's draw, not one everybody shares).
  const boardComp = straightCompleters(board.map((c) => c.rank));
  const fullComp = straightCompleters(all.map((c) => c.rank));
  let straightOuts = 0;
  for (const r of fullComp) {
    if (!boardComp.has(r)) straightOuts += 1;
  }
  const straightDraw =
    !value && straightOuts > 0 && made.category < HandCategory.STRAIGHT;

  const air = !value && !weakPair && !flushDraw && !straightDraw;
  return { value, weakPair, flushDraw, straightDraw, straightOuts, air };
}

/** The archetypes a drill can put a villain on. Ordered roughly strong → wide. */
export const ARCHETYPES: Record<string, RangeArchetype> = {
  value: {
    id: "value",
    label: "top pair or better — value hands only",
    keep: (c) => c.value,
  },
  valueAndDraws: {
    id: "valueAndDraws",
    label: "value hands plus flush/straight draws",
    keep: (c) => c.value || c.flushDraw || c.straightDraw,
  },
  drawsAndAir: {
    id: "drawsAndAir",
    label: "draws and air — a bluff-heavy range",
    keep: (c) => c.flushDraw || c.straightDraw || c.air,
  },
  weakAndDraws: {
    id: "weakAndDraws",
    label: "weak pairs and draws — a marginal range",
    keep: (c) => c.weakPair || c.flushDraw || c.straightDraw,
  },
  air: {
    id: "air",
    label: "pure air / missed overcards — bluffs",
    keep: (c) => c.air,
  },
  wide: {
    id: "wide",
    label: "any pair, draw, or overcards — a very wide range",
    keep: (c) => c.value || c.weakPair || c.flushDraw || c.straightDraw || c.air,
  },
};

/**
 * Every 2-card combo from the deck that doesn't collide with the dead cards
 * (hero + board + any others). Order is deterministic (deck order).
 */
export function allCombos(dead: Card[]): Card[][] {
  const deadIds = new Set(dead.map(cardId));
  const live = makeDeck().filter((c) => !deadIds.has(cardId(c)));
  const combos: Card[][] = [];
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      combos.push([live[i]!, live[j]!]);
    }
  }
  return combos;
}

/**
 * The concrete combos a villain holds when you put them on `archetype`, given
 * the board and the dead cards (hero's hole cards + board). Returns the matching
 * combos; an archetype that matches nothing on this board yields an empty array
 * (callers should fall back to a wider range).
 */
export function rangeCombos(
  archetype: RangeArchetype,
  board: Card[],
  dead: Card[],
): Card[][] {
  return allCombos(dead).filter((combo) => archetype.keep(classifyCombo(combo, board)));
}
