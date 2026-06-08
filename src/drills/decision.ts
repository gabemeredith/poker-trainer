/**
 * Call/Fold decision drill (concept "decision").
 *
 * A turn spot (4 community cards, one to come): hero holds a draw vs a known
 * villain hand. Pot $P, villain bets $B, so equity needed = B / (P + 2B). We
 * compute hero's TRUE equity with the Monte Carlo engine and the correct play
 * is Call iff trueEquity >= neededEquity. We only keep spots where the decision
 * is clear (|trueEquity - needed| >= MARGIN), resampling otherwise.
 */

import pc from "picocolors";

import {
  type Card,
  makeDeck,
  shuffle,
} from "../cards/card.js";
import type { Choice, Drill, DrillContext, Question } from "../coach/drill.js";
import { equity } from "../poker/equity.js";
import { outs } from "../poker/outs.js";

/** Minimum gap between true equity and required equity for a "clear" spot. */
export const DECISION_MARGIN = 0.05;
const EQUITY_ITERATIONS = 4000;
const MAX_ATTEMPTS = 40;

export interface DecisionTruth {
  hero: Card[];
  board: Card[]; // 4 cards (turn)
  villain: Card[];
  pot: number;
  bet: number;
  needed: number;
  trueEquity: number;
  shouldCall: boolean;
}

const POTS = [100, 120, 150, 200, 80];
const BET_FRACTIONS = [1 / 3, 1 / 2, 2 / 3, 1];

function neededEquity(pot: number, bet: number): number {
  return bet / (pot + 2 * bet);
}

function dealSpot(rng: () => number): { hero: Card[]; board: Card[]; villain: Card[] } {
  const deck = shuffle(makeDeck(), rng);
  const hero = [deck[0]!, deck[1]!];
  const villain = [deck[2]!, deck[3]!];
  const board = [deck[4]!, deck[5]!, deck[6]!, deck[7]!];
  return { hero, board, villain };
}

/**
 * Build a decision question plus truth. Resamples until the spot is clear; falls
 * back to the last sampled spot if the attempt cap is hit (still a valid, if
 * closer, decision).
 */
export function buildDecisionQuestion(
  rng: () => number,
  difficulty: number,
): { question: Question; truth: DecisionTruth } {
  const pot = POTS[Math.floor(rng() * POTS.length)]!;
  const betFrac = BET_FRACTIONS[Math.floor(rng() * BET_FRACTIONS.length)]!;
  const bet = Math.max(5, Math.round((pot * betFrac) / 5) * 5);
  const needed = neededEquity(pot, bet);

  let spot = dealSpot(rng);
  let trueEquity = 0;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    spot = dealSpot(rng);
    const result = equity({
      hero: spot.hero,
      board: spot.board,
      villains: [spot.villain],
      iterations: EQUITY_ITERATIONS,
      rng,
    });
    trueEquity = result.equity;
    if (Math.abs(trueEquity - needed) >= DECISION_MARGIN) break;
  }

  const shouldCall = trueEquity >= needed;
  const { hero, board, villain } = spot;

  const choices: Choice[] = [{ label: "Call" }, { label: "Fold" }];
  const correctIndex = shouldCall ? 0 : 1;

  const prompt = [
    pc.bold("Call or Fold?"),
    `${pc.bold("Hand:")}  ${colorCards(hero)}`,
    `${pc.bold("Board:")} ${colorCards(board)} ${pc.dim("(turn — one card to come)")}`,
    `Villain shows ${colorCards(villain)}.`,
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

      const o = outs(hero, board, villain);
      const ruleOf2 = o.count * 2;
      const neededPct = Math.round(needed * 100);
      const eqPct = Math.round(trueEquity * 100);

      // outs() counts cards that flip hero from behind to ahead; if hero is
      // already ahead it returns 0, so phrase that case as a made hand.
      const outsLine =
        o.count > 0
          ? `Outs to improve to the lead: ${pc.bold(String(o.count))} (${o.cards.map(labelOf).join(" ")}) → rule of 2: ≈ ${ruleOf2}% from the draw.`
          : trueEquity >= 0.5
            ? "You're already ahead here — this is a made hand, not a draw."
            : "No clean outs to take the lead with one card.";

      return [
        lead,
        outsLine,
        `Pot odds: you need B / (P + 2B) = ${bet} / ${pot + 2 * bet} = ${pc.bold(`${neededPct}%`)}.`,
        `Engine equity: ${pc.bold(`${eqPct}%`)}.`,
        shouldCall
          ? `${eqPct}% ≥ ${neededPct}%, so calling is +EV — ${pc.bold("Call")}.`
          : `${eqPct}% < ${neededPct}%, so you don't have the odds — ${pc.bold("Fold")}.`,
      ].join("\n");
    },
  };

  return {
    question,
    truth: { hero, board, villain, pot, bet, needed, trueEquity, shouldCall },
  };
}

// --- small local helpers (avoid importing the UI layer into a drill) ---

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
