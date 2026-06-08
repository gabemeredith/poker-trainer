/**
 * Bluff-catching drill (concept "bluff-catch").
 *
 * The river is out and you hold a *bluff-catcher*: a hand that beats every hand
 * villain is bluffing with but loses to every hand they're value-betting. Your
 * own cards no longer have outs, so the decision collapses to one number — how
 * often is villain bluffing? Call iff
 *
 *     P(bluff)  ≥  required equity = B / (P + 2B)
 *
 * That required equity is also the *minimum defence frequency* threshold and the
 * bluff:value ratio a balanced villain would use, which the explanation teaches.
 *
 * The bluff frequency is the read; hero's concrete cards are flavor (we bias the
 * deal toward a one-pair hand so "bluff-catcher" rings true) and don't drive the
 * math — that's the whole lesson.
 */

import pc from "picocolors";

import { type Card, makeDeck, shuffle } from "../cards/card.js";
import type { Choice, Drill, DrillContext, Question } from "../coach/drill.js";
import { HandCategory, evaluate } from "../poker/evaluator.js";

export const BLUFFCATCH_MARGIN = 0.05;

export interface BluffCatchTruth {
  hero: Card[];
  board: Card[]; // 5 cards (river)
  pot: number;
  bet: number;
  /** Required equity to call = B / (P + 2B). */
  needed: number;
  /** Villain's estimated bluff frequency, in [0,1]. */
  bluffFreq: number;
  shouldCall: boolean;
}

const POTS = [60, 80, 100, 120, 150, 200, 240, 300];
const BET_FRACTIONS = [1 / 3, 1 / 2, 2 / 3, 3 / 4, 1, 5 / 4, 3 / 2];
/** Plausible villain bluff frequencies to read them for. */
const BLUFF_FREQS = [0.1, 0.15, 0.2, 0.25, 0.3, 0.33, 0.4, 0.45, 0.5, 0.55, 0.6];

function neededEquity(pot: number, bet: number): number {
  return bet / (pot + 2 * bet);
}

/** Deal hero + a 5-card river board, biased toward hero holding exactly one pair. */
function dealBluffCatcher(rng: () => number): { hero: Card[]; board: Card[] } {
  let fallback: { hero: Card[]; board: Card[] } | null = null;
  for (let attempt = 0; attempt < 40; attempt++) {
    const deck = shuffle(makeDeck(), rng);
    const hero = [deck[0]!, deck[1]!];
    const board = deck.slice(2, 7);
    fallback ??= { hero, board };
    // A one-pair hand is the canonical bluff-catcher: beats air, loses to value.
    if (evaluate([...hero, ...board]).category === HandCategory.PAIR) {
      return { hero, board };
    }
  }
  return fallback!;
}

/** Build a bluff-catch question plus its truth. */
export function buildBluffCatchQuestion(
  rng: () => number,
  difficulty: number,
): { question: Question; truth: BluffCatchTruth } {
  const { hero, board } = dealBluffCatcher(rng);
  const pot = POTS[Math.floor(rng() * POTS.length)]!;
  const frac = BET_FRACTIONS[Math.floor(rng() * BET_FRACTIONS.length)]!;
  const bet = Math.max(5, Math.round((pot * frac) / 5) * 5);
  const needed = neededEquity(pot, bet);

  // Choose a bluff frequency that makes the decision clear; difficulty steers
  // toward closer (harder) reads.
  const clear = BLUFF_FREQS.map((f) => ({ f, gap: Math.abs(f - needed) })).filter(
    (c) => c.gap >= BLUFFCATCH_MARGIN,
  );
  clear.sort((a, b) => a.gap - b.gap);
  const pool = clear.length > 0 ? clear : [{ f: needed + 0.1, gap: 0.1 }];
  const pick = Math.min(pool.length - 1, Math.floor((1 - difficulty) * (pool.length - 1) + rng() * 0.999));
  const bluffFreq = pool[pool.length - 1 - pick]?.f ?? pool[pool.length - 1]!.f;

  const shouldCall = bluffFreq >= needed;
  const choices: Choice[] = [{ label: "Call" }, { label: "Fold" }];
  const correctIndex = shouldCall ? 0 : 1;

  const heroLabel = evaluate([...hero, ...board]).label;
  const bluffPct = Math.round(bluffFreq * 100);
  const neededPct = Math.round(needed * 100);

  const prompt = [
    pc.bold("Bluff Catch — River"),
    `${pc.bold("Hand:")}  ${colorCards(hero)} ${pc.dim(`(${heroLabel})`)}`,
    `${pc.bold("Board:")} ${colorCards(board)} ${pc.dim("(river — all cards out)")}`,
    "You hold a bluff-catcher: you beat the hands villain bluffs with, but lose to every hand they value-bet.",
    `Pot is ${pc.cyan(`$${pot}`)}; villain bets ${pc.cyan(`$${bet}`)}.`,
    `You read villain as bluffing here about ${pc.bold(`${bluffPct}%`)} of the time.`,
    "",
    "Call or fold?",
  ].join("\n");

  const question: Question = {
    concept: "bluff-catch",
    prompt,
    choices,
    correctIndex,
    explain(chosenIndex: number): string {
      const lead =
        chosenIndex === correctIndex
          ? pc.green("Correct.")
          : `${pc.red("Not quite.")} The right play is ${pc.bold(shouldCall ? "Call" : "Fold")}.`;
      return [
        lead,
        `You only beat bluffs, so the call needs villain to be bluffing at least as often as your price: B / (P + 2B) = ${bet} / ${pot + 2 * bet} = ${pc.bold(`${neededPct}%`)}.`,
        `You read them at ${pc.bold(`${bluffPct}%`)} bluffs.`,
        shouldCall
          ? `${bluffPct}% ≥ ${neededPct}%, so catching is +EV — ${pc.bold("Call")}.`
          : `${bluffPct}% < ${neededPct}%, so you're not getting bluffed at enough — ${pc.bold("Fold")}.`,
        pc.dim(
          `Mirror image: to bet this size balanced, villain should bluff ~${neededPct}% of the time — exactly the rate that makes your call break even.`,
        ),
      ].join("\n");
    },
  };

  return {
    question,
    truth: { hero, board, pot, bet, needed, bluffFreq, shouldCall },
  };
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

export const bluffCatchDrill: Drill = {
  concept: "bluff-catch",
  name: "Bluff Catching",
  generate(ctx: DrillContext): Question {
    return buildBluffCatchQuestion(ctx.rng, ctx.difficulty).question;
  },
};
