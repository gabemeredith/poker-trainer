/**
 * Bluffing drill (concept "bluffing").
 *
 * The river is out and you have no showdown value — checking wins $0. The only
 * way to win is to make villain fold. Betting $B into a $P pot risks $B to win
 * $P, so a pure bluff is +EV exactly when villain folds often enough:
 *
 *     fold equity needed  =  B / (P + B)
 *
 * Bet iff your estimated fold frequency clears that bar. Bigger bets need more
 * folds; blockers (holding a card that removes villain's strong hands) push the
 * fold frequency up, which the flavor and explanation lean on.
 */

import pc from "picocolors";

import { type Card, makeDeck, shuffle } from "../cards/card.js";
import type { Choice, Drill, DrillContext, Question } from "../coach/drill.js";
import { HandCategory, evaluate } from "../poker/evaluator.js";

export const BLUFF_MARGIN = 0.05;

export interface BluffingTruth {
  hero: Card[];
  board: Card[]; // 5 cards (river)
  pot: number;
  bet: number;
  /** Fold equity needed for a +EV bluff = B / (P + B). */
  needed: number;
  /** Estimated frequency villain folds to the bet, in [0,1]. */
  foldFreq: number;
  shouldBluff: boolean;
}

const POTS = [60, 80, 100, 120, 150, 200];
const BET_FRACTIONS = [1 / 3, 1 / 2, 2 / 3, 3 / 4, 1];
const FOLD_FREQS = [0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7];

function neededFoldEquity(pot: number, bet: number): number {
  return bet / (pot + bet);
}

/** Deal hero a no-showdown-value hand (high card) on a 5-card river board. */
function dealAir(rng: () => number): { hero: Card[]; board: Card[] } {
  let fallback: { hero: Card[]; board: Card[] } | null = null;
  for (let attempt = 0; attempt < 40; attempt++) {
    const deck = shuffle(makeDeck(), rng);
    const hero = [deck[0]!, deck[1]!];
    const board = deck.slice(2, 7);
    fallback ??= { hero, board };
    // "No showdown value" → hero plays the board or worse: high card only.
    if (evaluate([...hero, ...board]).category === HandCategory.HIGH_CARD) {
      return { hero, board };
    }
  }
  return fallback!;
}

/** Build a bluffing question plus its truth. */
export function buildBluffingQuestion(
  rng: () => number,
  difficulty: number,
): { question: Question; truth: BluffingTruth } {
  const { hero, board } = dealAir(rng);
  const pot = POTS[Math.floor(rng() * POTS.length)]!;
  const frac = BET_FRACTIONS[Math.floor(rng() * BET_FRACTIONS.length)]!;
  const bet = Math.max(5, Math.round((pot * frac) / 5) * 5);
  const needed = neededFoldEquity(pot, bet);

  const clear = FOLD_FREQS.map((f) => ({ f, gap: Math.abs(f - needed) })).filter(
    (c) => c.gap >= BLUFF_MARGIN,
  );
  clear.sort((a, b) => a.gap - b.gap);
  const pool = clear.length > 0 ? clear : [{ f: needed + 0.1, gap: 0.1 }];
  const pick = Math.min(pool.length - 1, Math.floor((1 - difficulty) * (pool.length - 1) + rng() * 0.999));
  const foldFreq = pool[pool.length - 1 - pick]?.f ?? pool[pool.length - 1]!.f;

  const shouldBluff = foldFreq >= needed;
  const choices: Choice[] = [{ label: "Bluff (bet)" }, { label: "Give up (check)" }];
  const correctIndex = shouldBluff ? 0 : 1;

  const foldPct = Math.round(foldFreq * 100);
  const neededPct = Math.round(needed * 100);
  const heroLabel = evaluate([...hero, ...board]).label;

  const prompt = [
    pc.bold("When to Bluff — River"),
    `${pc.bold("Hand:")}  ${colorCards(hero)} ${pc.dim(`(${heroLabel} — no showdown value)`)}`,
    `${pc.bold("Board:")} ${colorCards(board)} ${pc.dim("(river — all cards out)")}`,
    "Checking gives up — you can only win by folding villain out.",
    `Pot is ${pc.cyan(`$${pot}`)}. If you bet ${pc.cyan(`$${bet}`)}, you estimate villain folds about ${pc.bold(`${foldPct}%`)} of the time.`,
    "",
    "Fire the bluff, or give up?",
  ].join("\n");

  const question: Question = {
    concept: "bluffing",
    prompt,
    choices,
    correctIndex,
    explain(chosenIndex: number): string {
      const lead =
        chosenIndex === correctIndex
          ? pc.green("Correct.")
          : `${pc.red("Not quite.")} The right play is ${pc.bold(shouldBluff ? "Bluff" : "Give up")}.`;
      return [
        lead,
        `You risk $${bet} to win the $${pot} pot, so the bluff needs villain to fold B / (P + B) = ${bet} / ${pot + bet} = ${pc.bold(`${neededPct}%`)} of the time.`,
        `You estimate folds at ${pc.bold(`${foldPct}%`)}.`,
        shouldBluff
          ? `${foldPct}% ≥ ${neededPct}%, so betting prints money even with no equity — ${pc.bold("Bluff")}.`
          : `${foldPct}% < ${neededPct}%, so the bluff loses more than it wins — ${pc.bold("Give up")}.`,
        pc.dim(
          "Bigger bets need more folds; blockers to villain's strong hands raise the fold rate. With a draw, your equity-when-called lowers the bar further (a semi-bluff).",
        ),
      ].join("\n");
    },
  };

  return {
    question,
    truth: { hero, board, pot, bet, needed, foldFreq, shouldBluff },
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

export const bluffingDrill: Drill = {
  concept: "bluffing",
  name: "When to Bluff",
  generate(ctx: DrillContext): Question {
    return buildBluffingQuestion(ctx.rng, ctx.difficulty).question;
  },
};
