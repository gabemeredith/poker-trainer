/**
 * Hand Buckets drill (concept "hand-buckets").
 *
 * The river is out, the action has been raise preflop, bet flop, bet turn,
 * call, call, and villain now checks to hero. Before picking a bet size a
 * player should be able to name, in under two seconds, what job their hand is
 * doing: are worse hands calling (bet for VALUE), does hero beat nothing but
 * block the hands that would call (BLUFF), does hero beat the bluffs but lose
 * to the calls (SHOWDOWN VALUE, check it down), or is the hand too weak for
 * either job (GIVE UP)?
 *
 * The bucket is never hand-authored: it is derived from three numbers the
 * engine computes from the real range, so the grading matches the same math
 * a solver would use, not a gut feel.
 *
 *  - eqTotal:  hero's exact equity vs the whole villain range (river.ts).
 *  - eqCall:   hero's exact equity vs only the combos that would call a bet
 *              (river.ts's calling model: value hands and weak pairs).
 *  - blocker:  how many of those calling combos hero's own cards remove.
 *
 * Precedence (first match wins) mirrors how a player should actually reason
 * at the table: first ask "do worse hands call me" (VALUE beats everything
 * else, since betting for value is almost always right when true), then "do
 * I have nothing but block the calls" (BLUFF), then "do I beat the bluffs
 * but lose to the calls" (SHOWDOWN VALUE), and only if none of that applies
 * does the hand fall to GIVE UP.
 */

import pc from "picocolors";

import { type Card, cardLabel, makeDeck, shuffle } from "../cards/card.js";
import type { Choice, Drill, DrillContext, Question } from "../coach/drill.js";
import { ARCHETYPES, type RangeArchetype, rangeCombos } from "../poker/range.js";
import {
  blockerScore,
  boardTextureTags,
  callingCombos,
  heroHandClass,
  riverEquityVsRange,
  spotId,
} from "../poker/river.js";

export const BUCKETS = ["VALUE", "BLUFF", "SHOWDOWN VALUE", "GIVE UP"] as const;
export type Bucket = (typeof BUCKETS)[number];

// Grading thresholds, exported so they can be tuned against a labeled spot
// set later.
export const VALUE_EQ_CALL = 0.55;
export const BLUFF_EQ_TOTAL = 0.35;
export const BLUFF_BLOCKER_MIN = 4; // calling combos your hand must remove
export const SDV_EQ_TOTAL = 0.45;
export const SDV_EQ_CALL = 0.45;

/**
 * Classify hero's hand into its river job. Evaluated in order, first match
 * wins:
 *
 *  1. VALUE: worse hands call your bet (eqCall clears the bar on its own).
 *  2. BLUFF: you beat almost nothing, but your cards block enough of the
 *     calling range that betting still makes them fold often enough.
 *  3. SHOWDOWN VALUE: you beat the bluffs but lose to the calls, so betting
 *     only gets called by better; check it down instead.
 *  4. GIVE UP: too weak to bet for value or as a bluff, and not worth a call
 *     either.
 */
export function classifyBucket(eqTotal: number, eqCall: number, blocker: number): Bucket {
  if (eqCall >= VALUE_EQ_CALL) return "VALUE";
  if (eqTotal < BLUFF_EQ_TOTAL && blocker >= BLUFF_BLOCKER_MIN) return "BLUFF";
  if (eqTotal >= SDV_EQ_TOTAL && eqCall < SDV_EQ_CALL) return "SHOWDOWN VALUE";
  return "GIVE UP";
}

export interface HandBucketsTruth {
  hero: Card[];
  board: Card[];
  pot: number;
  bet: number;
  archetypeId: string;
  eqTotal: number; // exact equity vs the full villain range (riverEquityVsRange)
  eqCall: number; // exact equity vs callingCombos(range, board)
  blocker: number; // blockerScore(hero, callRange)
  bucket: Bucket;
}

const POTS = [60, 80, 100, 120, 150, 200];
/** Villain archetypes a harder spot can be drawn from, beyond the default wide range. */
const HARDER_ARCHETYPE_IDS = ["valueAndDraws", "weakAndDraws", "wide"] as const;
const MIN_RANGE_COMBOS = 30;
const MAX_DEAL_ATTEMPTS = 50;

const REASON_BY_BUCKET: Record<Bucket, string> = {
  VALUE: "Worse hands call, so bet for value.",
  BLUFF: "You beat nothing but your cards block the calls, bluff.",
  "SHOWDOWN VALUE": "You beat the bluffs but only calls beat you, check it down.",
  "GIVE UP": "Too weak to bet, too weak to call, give up.",
};

/** The player-facing read label, without the qualifier after the dash. */
function archetypeLabel(a: RangeArchetype): string {
  return a.label.split(" — ")[0]!;
}

function colorCards(cards: readonly Card[]): string {
  return cards
    .map((c) => (c.suit === "h" || c.suit === "d" ? pc.red(cardLabel(c)) : pc.dim(cardLabel(c))))
    .join(" ");
}

/** Pick a villain archetype: harder difficulty is more likely to draw a narrower read. */
function pickArchetype(rng: () => number, difficulty: number): RangeArchetype {
  if (rng() < difficulty) {
    const id = HARDER_ARCHETYPE_IDS[Math.floor(rng() * HARDER_ARCHETYPE_IDS.length)]!;
    return ARCHETYPES[id]!;
  }
  return ARCHETYPES.wide!;
}

interface DealtSpot {
  hero: Card[];
  board: Card[];
  archetype: RangeArchetype;
  range: Card[][];
  callRange: Card[][];
}

/**
 * Deal hero + a 5-card river board and put villain on an archetype-derived
 * range, redealing when the range is too thin to reason about (fewer than
 * MIN_RANGE_COMBOS combos) or when nothing in it would call a bet (an empty
 * calling range makes eqCall undefined). After MAX_DEAL_ATTEMPTS, fall back
 * to the "wide" archetype on the last dealt hand and board: it covers value,
 * weak pairs, draws, and air, so it practically always clears both bars.
 */
function dealSpot(rng: () => number, difficulty: number): DealtSpot {
  let lastHero: Card[] = [];
  let lastBoard: Card[] = [];

  for (let attempt = 0; attempt < MAX_DEAL_ATTEMPTS; attempt++) {
    const deck = shuffle(makeDeck(), rng);
    const hero = [deck[0]!, deck[1]!];
    const board = deck.slice(2, 7);
    lastHero = hero;
    lastBoard = board;

    const archetype = pickArchetype(rng, difficulty);
    const dead = [...hero, ...board];
    const range = rangeCombos(archetype, board, dead);
    const callRange = callingCombos(range, board);
    if (range.length >= MIN_RANGE_COMBOS && callRange.length > 0) {
      return { hero, board, archetype, range, callRange };
    }
  }

  const archetype = ARCHETYPES.wide!;
  const dead = [...lastHero, ...lastBoard];
  const range = rangeCombos(archetype, lastBoard, dead);
  const callRange = callingCombos(range, lastBoard);
  return { hero: lastHero, board: lastBoard, archetype, range, callRange };
}

/** Build a hand-buckets question plus its truth. */
export function buildHandBucketsQuestion(
  rng: () => number,
  difficulty: number,
): { question: Question; truth: HandBucketsTruth } {
  const { hero, board, archetype, range, callRange } = dealSpot(rng, difficulty);

  const pot = POTS[Math.floor(rng() * POTS.length)]!;
  const bet = Math.round((pot * 2) / 3);

  const eqTotal = riverEquityVsRange(hero, board, range).equity;
  // callRange is guaranteed nonempty by the redeal rule above.
  const eqCall = riverEquityVsRange(hero, board, callRange).equity;
  const blocker = blockerScore(hero, callRange);

  const bucket = classifyBucket(eqTotal, eqCall, blocker);
  const choices: Choice[] = BUCKETS.map((label) => ({ label }));
  const correctIndex = BUCKETS.indexOf(bucket);

  const prompt = [
    pc.bold("Hand Buckets"),
    "You raised preflop and bet the flop and turn. Villain called both streets and now checks the river.",
    `You read villain as ${pc.bold(archetypeLabel(archetype))}.`,
    `${pc.bold("Board:")} ${colorCards(board)}`,
    `${pc.bold("Hand:")}  ${colorCards(hero)}`,
    `Pot is ${pc.cyan(`$${pot}`)}.`,
    "",
    `If you bet ${pc.cyan(`$${bet}`)}, what is this hand's job?`,
  ].join("\n");

  const question: Question = {
    concept: "hand-buckets",
    prompt,
    choices,
    correctIndex,
    explain(chosenIndex: number): string {
      const lead =
        chosenIndex === correctIndex
          ? pc.green(`Correct. This hand is ${pc.bold(bucket)}.`)
          : `${pc.red("Not quite.")} This hand's job is ${pc.bold(bucket)}.`;
      const eqTotalPct = Math.round(eqTotal * 100);
      const eqCallPct = Math.round(eqCall * 100);
      const numbers = `Equity vs range ${eqTotalPct}%, vs calls ${eqCallPct}%, blocks ${blocker} calling combos.`;
      return [lead, numbers, REASON_BY_BUCKET[bucket]].join("\n");
    },
    spotId: spotId(hero, board),
    tags: [...boardTextureTags(board), heroHandClass(hero, board)],
  };

  return {
    question,
    truth: { hero, board, pot, bet, archetypeId: archetype.id, eqTotal, eqCall, blocker, bucket },
  };
}

export const handBucketsDrill: Drill = {
  concept: "hand-buckets",
  name: "Hand Buckets",
  generate(ctx: DrillContext): Question {
    return buildHandBucketsQuestion(ctx.rng, ctx.difficulty).question;
  },
};
