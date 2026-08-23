/**
 * Blocker-reading drill (concept "blockers").
 *
 * The river is out, villain checks, and hero holds four *candidate* bluffing
 * hands that are all genuine air, none of them win at showdown against
 * villain's range. Since none of the four hands has any hand-strength to
 * fall back on, the choice of which one to bluff with comes down entirely to
 * card removal: which candidate's two cards knock out the most combos from
 * the range that would otherwise call a bet? Fewer combos left to call means
 * more folds, which is the whole case for betting air in the first place.
 *
 * The ranking truth is `blockerScore` from `river.ts` (calling combos removed
 * by holding the candidate). Equity (`riverEquityVsRange`) is only used as
 * the gate that proves a candidate really is air, it doesn't drive the
 * ranking, that's the lesson: two hands can be equally hopeless at showdown
 * yet very different bluffs.
 */

import pc from "picocolors";

import { type Card, cardId, cardLabel, makeDeck, shuffle } from "../cards/card.js";
import type { Choice, Drill, DrillContext, Question } from "../coach/drill.js";
import { HandCategory, evaluate } from "../poker/evaluator.js";
import { ARCHETYPES, allCombos, rangeCombos } from "../poker/range.js";
import {
  blockerScore,
  boardTextureTags,
  callingCombos,
  riverEquityVsRange,
  spotId,
} from "../poker/river.js";

/** A candidate must have less equity than this vs the full villain range to count as air. */
export const AIR_EQ_MAX = 0.25;

export interface BlockerCandidate {
  hand: Card[];
  /** Exact equity vs the full villain range (riverEquityVsRange). */
  eqTotal: number;
  /** blockerScore(hand, callRange): calling combos removed by holding this hand. */
  score: number;
}

export interface BlockersTruth {
  board: Card[];
  pot: number;
  bet: number;
  archetypeId: string;
  /** Villain's full range (dead cards: board only). */
  range: Card[][];
  /** callingCombos(range, board). */
  callRange: Card[][];
  /** Exactly 4, in choice order. */
  candidates: BlockerCandidate[];
  /** Strict argmax of score. */
  bestIndex: number;
}

const POTS = [60, 80, 100, 120, 150, 200];
const MIN_RANGE = 40;
const MIN_CALL_RANGE = 10;
const DEAL_ATTEMPTS = 50;
/** How many candidates get the expensive exact-equity check per deal. */
const EQUITY_CHECK_CAP = 60;

/** True if any card in `a` also appears in `b`. */
function collides(a: readonly Card[], b: readonly Card[]): boolean {
  const ids = new Set(a.map(cardId));
  return b.some((c) => ids.has(cardId(c)));
}

/** Render a candidate hand for the choice list / explanation, e.g. "A♠ 5♦". */
function handLabel(hand: readonly Card[]): string {
  return hand.map(cardLabel).join(" ");
}

/**
 * Walk a shuffled list of every remaining combo, collecting air candidates
 * (equity vs the full range under AIR_EQ_MAX) with four distinct blocker
 * scores. Distinct scores guarantee a strict, unambiguous argmax, exactly
 * what the drill needs to grade.
 *
 * Computing `riverEquityVsRange` against a wide range (often 1000+ combos)
 * is the expensive step, so every combo is first screened with a single cheap
 * `evaluate` call: a hand can only be air if it doesn't form a made hand
 * *beyond whatever the board already forces on everyone*. The board's own 5
 * cards are always a legal 5-card hand (evaluate() tries every 5-of-7
 * subset, including "drop both hole cards"), so its category is the floor
 * every hero hand shares, on a rainbow unconnected board that floor is
 * HIGH_CARD, but on a paired board it's already PAIR, and so on. A hero
 * combo whose overall category matches that floor hasn't paired, tripped, or
 * drawn to anything of its own (kickers may still differ, that doesn't
 * change category), so it's the only kind of hand that can possibly clear
 * AIR_EQ_MAX; anything that improves on the board's category is skipped
 * before ever touching the range. Only the survivors get the expensive exact
 * check, capped so a single deal can't blow the performance budget. Returns
 * null if the board doesn't yield 4 distinct-score air candidates within the
 * cap.
 */
function findAirCandidates(
  rng: () => number,
  board: Card[],
  range: Card[][],
  callRange: Card[][],
): BlockerCandidate[] | null {
  const pool = shuffle(allCombos(board), rng);
  const found: BlockerCandidate[] = [];
  let equityChecks = 0;

  const boardCategory = evaluate(board).category;

  for (const hand of pool) {
    if (equityChecks >= EQUITY_CHECK_CAP) break;

    // Cheap pre-filter: only a hand that doesn't improve on the board's own
    // category can possibly be air (evaluate() here is O(1) vs O(range) for
    // the real equity check below).
    if (evaluate([...hand, ...board]).category !== boardCategory) continue;

    // Explicit collision filter: villain's range was built with only the
    // board as dead cards, so it can still contain this exact candidate's
    // cards. riverEquityVsRange also filters defensively, but we need the
    // live range up front to know whether there's anything left to score.
    const liveRange = range.filter((combo) => !collides(hand, combo));
    if (liveRange.length === 0) continue;

    equityChecks++;
    const eqTotal = riverEquityVsRange(hand, board, liveRange).equity;
    if (eqTotal >= AIR_EQ_MAX) continue;

    const score = blockerScore(hand, callRange);
    if (found.some((c) => c.score === score)) continue; // need 4 distinct scores

    found.push({ hand, eqTotal, score });
    if (found.length === 4) return found;
  }

  return null;
}

interface DealtSpot {
  board: Card[];
  archetypeId: string;
  range: Card[][];
  callRange: Card[][];
  candidates: BlockerCandidate[];
}

/**
 * Deal a board and villain range wide enough to support the drill (>= 40
 * range combos, >= 10 of which continue vs a bet), then sample 4 air
 * candidates with distinct blocker scores. Redeals the whole spot on failure,
 * capped so generation is always bounded.
 */
function dealBlockersSpot(rng: () => number, difficulty: number): DealtSpot | null {
  for (let attempt = 0; attempt < DEAL_ATTEMPTS; attempt++) {
    const deck = shuffle(makeDeck(), rng);
    const board = deck.slice(0, 5);

    // Restrict to unpaired, unmade boards (no pair/straight/flush using only
    // the board's own 5 cards). On a made board every hero hand is stuck
    // with at least that made hand (see findAirCandidates), so a "pure air"
    // hero hand with real showdown value near zero is rare and expensive to
    // find there; unpaired boards are where genuine air bluffs actually live.
    if (evaluate(board).category !== HandCategory.HIGH_CARD) continue;

    const archetypeId = rng() < difficulty ? "valueAndDraws" : "wide";
    const range = rangeCombos(ARCHETYPES[archetypeId]!, board, board);
    if (range.length < MIN_RANGE) continue;

    const callRange = callingCombos(range, board);
    if (callRange.length < MIN_CALL_RANGE) continue;

    const candidates = findAirCandidates(rng, board, range, callRange);
    if (candidates) {
      return { board, archetypeId, range, callRange, candidates };
    }
  }
  return null;
}

/** Build a blockers question plus its truth. */
export function buildBlockersQuestion(
  rng: () => number,
  difficulty: number,
): { question: Question; truth: BlockersTruth } {
  const spot = dealBlockersSpot(rng, difficulty);
  if (!spot) {
    throw new Error(
      "buildBlockersQuestion: could not deal a board with 4 distinct-score air bluffs within the attempt cap.",
    );
  }
  const { board, archetypeId, range, callRange, candidates } = spot;

  let bestIndex = 0;
  for (let i = 1; i < candidates.length; i++) {
    if (candidates[i]!.score > candidates[bestIndex]!.score) bestIndex = i;
  }

  const pot = POTS[Math.floor(rng() * POTS.length)]!;
  const bet = Math.round(pot * 0.75); // polarized river sizing

  const archetype = ARCHETYPES[archetypeId]!;
  const boardStr = board.map(cardLabel).join(" ");
  const choices: Choice[] = candidates.map((c) => ({ label: handLabel(c.hand) }));

  const prompt = [
    pc.bold("Blockers"),
    `The river is out. Villain checks. All four hands below are pure air, none can win at showdown. You want to bluff ${pc.cyan(`$${bet}`)} into ${pc.cyan(`$${pot}`)}.`,
    `${pc.bold("Villain's range:")} ${pc.dim(archetype.label)}`,
    `${pc.bold("Board:")} ${boardStr}`,
    "",
    "Which hand is the best bluff?",
  ].join("\n");

  // The candidate hand varies with the answer, so the hero half of the spot
  // id is anchored on the correct hand (bestIndex); the board half is what
  // actually identifies the deal for analytics/dedupe purposes.
  const question: Question = {
    concept: "blockers",
    prompt,
    choices,
    correctIndex: bestIndex,
    explain(chosenIndex: number): string {
      const lead =
        chosenIndex === bestIndex
          ? pc.green("Correct.")
          : `${pc.red("Not quite.")} The best bluff was ${pc.bold(handLabel(candidates[bestIndex]!.hand))}.`;

      const lines = candidates.map((c, i) => {
        const marker =
          i === bestIndex
            ? pc.green(" (best)")
            : i === chosenIndex
              ? pc.yellow(" (your pick)")
              : "";
        return `${handLabel(c.hand)}  blocks ${pc.bold(String(c.score))} calling combos${marker}`;
      });

      const closer =
        "The best bluff blocks the most hands that would call, the fewer real calls left in villain's range, the more often the bluff just wins the pot.";

      return [lead, ...lines, closer].join("\n");
    },
    spotId: spotId(candidates[bestIndex]!.hand, board),
    tags: [...boardTextureTags(board), "air"],
  };

  return {
    question,
    truth: { board, pot, bet, archetypeId, range, callRange, candidates, bestIndex },
  };
}

export const blockersDrill: Drill = {
  concept: "blockers",
  name: "Blockers",
  generate(ctx: DrillContext): Question {
    return buildBlockersQuestion(ctx.rng, ctx.difficulty).question;
  },
};
