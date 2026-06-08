/**
 * Call/Fold decision drill (concept "decision").
 *
 * Realistic framing: you don't get to see villain's cards — you put them on a
 * *range* ("top pair or better", "draws and air", …) and decide whether your
 * equity against that whole range beats the price. We deal hero + a flop or turn
 * board, put villain on a random range read, compute hero's true equity vs that
 * range with the Monte Carlo engine, then choose a bet size whose required
 * equity (B / (P + 2B)) lands clearly on one side of hero's equity — so every
 * spot has an unambiguous Call or Fold.
 */

import pc from "picocolors";

import { type Card, makeDeck, shuffle } from "../cards/card.js";
import type { Choice, Drill, DrillContext, Question } from "../coach/drill.js";
import { equityVsRange } from "../poker/equity.js";
import { evaluate } from "../poker/evaluator.js";
import { ARCHETYPES, type RangeArchetype, rangeCombos } from "../poker/range.js";

/** Minimum gap between hero's equity and the required equity for a "clear" spot. */
export const DECISION_MARGIN = 0.05;
const EQUITY_ITERATIONS = 2500;

export interface DecisionTruth {
  hero: Card[];
  board: Card[]; // 3 (flop) or 4 (turn) cards
  street: "flop" | "turn";
  /** The range read villain was put on. */
  archetype: string;
  pot: number;
  bet: number;
  needed: number;
  trueEquity: number;
  shouldCall: boolean;
}

const POTS = [60, 80, 100, 120, 150, 200, 240];
/** Bet sizes as a fraction of pot — quarter pot up through a 2x overbet. */
const BET_FRACTIONS = [1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4, 1, 5 / 4, 3 / 2, 2];

/** Range reads a betting villain plausibly turns up with, paired with flavor. */
const READS: { archetype: RangeArchetype; story: string }[] = [
  { archetype: ARCHETYPES.value!, story: "a tight player who only bets made hands" },
  { archetype: ARCHETYPES.valueAndDraws!, story: "an aggressive reg betting value and draws" },
  { archetype: ARCHETYPES.weakAndDraws!, story: "a loose player betting any piece" },
  { archetype: ARCHETYPES.drawsAndAir!, story: "a habitual bluffer firing draws and air" },
  { archetype: ARCHETYPES.wide!, story: "an unknown splashing in with a wide range" },
];

const POSITIONS = ["the BB", "the SB", "the CO", "the button", "UTG"] as const;

function neededEquity(pot: number, bet: number): number {
  return bet / (pot + 2 * bet);
}

/**
 * Build a decision question plus truth. Equity vs the range is computed once;
 * the bet size is then chosen so the call/fold is clear (gap ≥ DECISION_MARGIN),
 * with difficulty steering toward closer (harder) or wider (easier) spots.
 */
export function buildDecisionQuestion(
  rng: () => number,
  difficulty: number,
): { question: Question; truth: DecisionTruth } {
  const deck = shuffle(makeDeck(), rng);
  const hero = [deck[0]!, deck[1]!];
  const street: "flop" | "turn" = rng() < 0.5 ? "flop" : "turn";
  const boardLen = street === "flop" ? 3 : 4;
  const board = deck.slice(2, 2 + boardLen);

  // Put villain on a range read; fall back to a wider range if this board
  // leaves the chosen archetype empty.
  const read = READS[Math.floor(rng() * READS.length)]!;
  const dead = [...hero, ...board];
  let archetype = read.archetype;
  let range = rangeCombos(archetype, board, dead);
  if (range.length === 0) {
    archetype = ARCHETYPES.wide!;
    range = rangeCombos(archetype, board, dead);
  }

  const { equity: trueEquity } = equityVsRange({
    hero,
    board,
    range,
    iterations: EQUITY_ITERATIONS,
    rng,
  });

  // Enumerate candidate sizes and keep only those that make the decision clear.
  const pot = POTS[Math.floor(rng() * POTS.length)]!;
  const candidates = BET_FRACTIONS.map((frac) => {
    const bet = Math.max(5, Math.round((pot * frac) / 5) * 5);
    const needed = neededEquity(pot, bet);
    return { bet, needed, gap: Math.abs(trueEquity - needed) };
  }).filter((c) => c.gap >= DECISION_MARGIN);

  // Sort by gap so difficulty can pick a closer (hard) or wider (easy) spot.
  // The band of required equities (≈17%–40%) is wider than 2·MARGIN, so at
  // least one clear size always exists for any equity; the fallback is defensive.
  candidates.sort((a, b) => a.gap - b.gap);
  const pool = candidates.length > 0
    ? candidates
    : BET_FRACTIONS.map((frac) => {
        const bet = Math.max(5, Math.round((pot * frac) / 5) * 5);
        const needed = neededEquity(pot, bet);
        return { bet, needed, gap: Math.abs(trueEquity - needed) };
      }).sort((a, b) => b.gap - a.gap);
  // difficulty 0 → widest gap (end of list), 1 → tightest (start). Bias the pick.
  const idx = Math.min(pool.length - 1, Math.floor((1 - difficulty) * (pool.length - 1) + rng() * 0.999));
  const chosen = pool[pool.length - 1 - idx] ?? pool[pool.length - 1]!;
  const { bet, needed } = chosen;

  const shouldCall = trueEquity >= needed;
  const choices: Choice[] = [{ label: "Call" }, { label: "Fold" }];
  const correctIndex = shouldCall ? 0 : 1;

  const position = POSITIONS[Math.floor(rng() * POSITIONS.length)]!;
  const streetWord = street === "flop" ? "flop — two cards to come" : "turn — one card to come";

  const prompt = [
    pc.bold("Call or Fold?"),
    `${pc.bold("Hand:")}  ${colorCards(hero)}`,
    `${pc.bold("Board:")} ${colorCards(board)} ${pc.dim(`(${streetWord})`)}`,
    `${position} bets into you. You read them for ${pc.bold(archetypeLabel(archetype))}.`,
    pc.dim(`(${read.story})`),
    `Pot is ${pc.cyan(`$${pot}`)}; villain bets ${pc.cyan(`$${bet}`)}.`,
    "",
    "Do you call or fold?",
  ].join("\n");

  const question: Question = {
    concept: "decision",
    prompt,
    choices,
    correctIndex,
    explain(chosenIndex: number): string {
      const lead =
        chosenIndex === correctIndex
          ? pc.green("Correct.")
          : `${pc.red("Not quite.")} The right play is ${pc.bold(shouldCall ? "Call" : "Fold")}.`;

      const neededPct = Math.round(needed * 100);
      const eqPct = Math.round(trueEquity * 100);
      const heroHand = evaluate([...hero, ...board]).label;

      const lines = [
        lead,
        `Your hand right now: ${pc.bold(heroHand)}.`,
        `Vs their range (${archetypeLabel(archetype)}), the engine puts your equity at ${pc.bold(`${eqPct}%`)}.`,
        `Pot odds: you need B / (P + 2B) = ${bet} / ${pot + 2 * bet} = ${pc.bold(`${neededPct}%`)}.`,
        shouldCall
          ? `${eqPct}% ≥ ${neededPct}%, so calling is +EV — ${pc.bold("Call")}.`
          : `${eqPct}% < ${neededPct}%, so you don't have the odds — ${pc.bold("Fold")}.`,
      ];
      if (street === "flop") {
        lines.push(
          pc.dim("(Simplified: assumes you realize this equity to showdown.)"),
        );
      }
      return lines.join("\n");
    },
  };

  return {
    question,
    truth: {
      hero,
      board,
      street,
      archetype: archetype.id,
      pot,
      bet,
      needed,
      trueEquity,
      shouldCall,
    },
  };
}

// --- small local helpers (avoid importing the UI layer into a drill) ---

/** The player-facing read label, without the trailing "— …" qualifier. */
function archetypeLabel(a: RangeArchetype): string {
  return a.label.split(" — ")[0]!;
}

function labelOf(card: Card): string {
  const RANK: Record<number, string> = {
    2: "2", 3: "3", 4: "4", 5: "5", 6: "6", 7: "7", 8: "8", 9: "9",
    10: "T", 11: "J", 12: "Q", 13: "K", 14: "A",
  };
  const SUIT: Record<string, string> = { c: "♣", d: "♦", h: "♥", s: "♠" };
  return `${RANK[card.rank]}${SUIT[card.suit]}`;
}

function colorCards(cards: readonly Card[]): string {
  return cards
    .map((c) => (c.suit === "h" || c.suit === "d" ? pc.red(labelOf(c)) : pc.dim(labelOf(c))))
    .join(" ");
}

export const decisionDrill: Drill = {
  concept: "decision",
  name: "Call / Fold Decisions",
  generate(ctx: DrillContext): Question {
    return buildDecisionQuestion(ctx.rng, ctx.difficulty).question;
  },
};
