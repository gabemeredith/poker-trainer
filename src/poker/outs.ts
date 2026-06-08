/**
 * Outs detection.
 *
 * An "out" is a currently-unseen single card that, when added to the board
 * (the next street), turns hero from NOT winning (losing or tied) into WINNING
 * (strictly ahead) versus a specific villain hand.
 */

import { type Card, cardId, makeDeck } from "../cards/card.js";
import { compareHands, evaluate } from "./evaluator.js";

export interface OutsResult {
  count: number;
  cards: Card[];
}

/**
 * Compute hero's outs versus a known villain hand.
 *
 * @param hero    Hero's 2 hole cards.
 * @param board   3 (flop) or 4 (turn) community cards.
 * @param villain Villain's 2 hole cards.
 */
export function outs(hero: Card[], board: Card[], villain: Card[]): OutsResult {
  if (hero.length !== 2) {
    throw new Error(`outs: hero must have exactly 2 cards, got ${hero.length}.`);
  }
  if (villain.length !== 2) {
    throw new Error(`outs: villain must have exactly 2 cards, got ${villain.length}.`);
  }
  if (board.length !== 3 && board.length !== 4) {
    throw new Error(`outs: board must have 3 or 4 cards, got ${board.length}.`);
  }

  // Hero must currently be NOT winning for there to be outs to improve to a win.
  const heroNow = evaluate([...hero, ...board]);
  const villainNow = evaluate([...villain, ...board]);
  // (We don't early-return on already-winning; if hero already wins there are
  // no "improvement to win" outs by definition, and the loop below would still
  // require strictly winning after the card — which hero may already do. To
  // match the textbook definition of drawing outs we only count cards that flip
  // a non-winning state to a winning one.)

  const known = new Set<number>(
    [...hero, ...board, ...villain].map(cardId),
  );

  const result: Card[] = [];
  for (const card of makeDeck()) {
    if (known.has(cardId(card))) continue;

    const newBoard = [...board, card];
    const heroVal = evaluate([...hero, ...newBoard]);
    const villainVal = evaluate([...villain, ...newBoard]);

    // After the card, hero must be strictly ahead.
    if (compareHands(heroVal, villainVal) <= 0) continue;

    // And before the card hero must NOT have been strictly ahead, so this card
    // is what changes the outcome.
    if (compareHands(heroNow, villainNow) > 0) continue;

    result.push(card);
  }

  return { count: result.length, cards: result };
}
