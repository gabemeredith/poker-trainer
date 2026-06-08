/**
 * Implied-odds drill (concept "implied-odds").
 *
 * You're on the turn with a draw and one card to come. The *immediate* price is
 * too steep — your draw equity is below B / (P + 2B), so a pure pot-odds call
 * folds. But money left behind changes the math: when you hit, you expect to win
 * an extra $W on the river. Folding in your favor, the call is +EV when
 *
 *     equity  ≥  B / (P + 2B + W)
 *
 * i.e. the extra you stand to win shrinks the effective price. The drill always
 * sets up a spot where immediate odds say fold, then asks whether the implied
 * odds are enough to call anyway.
 */

import pc from "picocolors";

import { type Card, makeDeck, shuffle } from "../cards/card.js";
import type { Choice, Drill, DrillContext, Question } from "../coach/drill.js";
import { classifyCombo } from "../poker/range.js";

export const IMPLIED_MARGIN = 0.04;
/** Unseen cards on the turn: 52 − 2 hero − 4 board. */
const TURN_UNSEEN = 46;

export interface ImpliedOddsTruth {
  hero: Card[];
  board: Card[]; // 4 cards (turn)
  draw: "flush draw" | "open-ended straight draw" | "gutshot";
  outs: number;
  equity: number;
  pot: number;
  bet: number;
  /** Immediate price = B / (P + 2B) — by construction this exceeds equity. */
  immediateNeeded: number;
  /** Extra hero expects to win on the river when the draw hits. */
  impliedWin: number;
  /** Effective price with implied odds = B / (P + 2B + W). */
  effectiveNeeded: number;
  shouldCall: boolean;
}

const POTS = [60, 80, 100, 120, 150, 200];
const BET_FRACTIONS = [1 / 2, 2 / 3, 3 / 4, 1];

interface Draw {
  hero: Card[];
  board: Card[];
  kind: ImpliedOddsTruth["draw"];
  outs: number;
}

/** Deal a turn spot where hero holds exactly one clean draw (no made value). */
function dealDraw(rng: () => number): Draw | null {
  for (let attempt = 0; attempt < 60; attempt++) {
    const deck = shuffle(makeDeck(), rng);
    const hero = [deck[0]!, deck[1]!];
    const board = deck.slice(2, 6); // turn = 4 cards
    const c = classifyCombo(hero, board);
    if (c.value) continue; // we want a draw, not a made hand
    const hasFlush = c.flushDraw;
    const hasStraight = c.straightDraw;
    if (hasFlush && hasStraight) continue; // skip monster combo draws
    if (hasFlush) return { hero, board, kind: "flush draw", outs: 9 };
    if (hasStraight && c.straightOuts >= 2) {
      return { hero, board, kind: "open-ended straight draw", outs: 8 };
    }
    if (hasStraight && c.straightOuts === 1) {
      return { hero, board, kind: "gutshot", outs: 4 };
    }
  }
  return null;
}

function round5(x: number): number {
  return Math.max(5, Math.round(x / 5) * 5);
}

/** Build an implied-odds question plus its truth. */
export function buildImpliedOddsQuestion(
  rng: () => number,
  difficulty: number,
): { question: Question; truth: ImpliedOddsTruth } {
  // Find a draw and a bet size whose immediate price beats hero's equity.
  let draw: Draw | null = null;
  let pot = 0;
  let bet = 0;
  let immediateNeeded = 0;
  let equity = 0;
  for (let attempt = 0; attempt < 40 && draw === null; attempt++) {
    const d = dealDraw(rng);
    if (d === null) continue;
    const eq = d.outs / TURN_UNSEEN;
    const p = POTS[Math.floor(rng() * POTS.length)]!;
    // Sizings where immediate odds clearly say fold (needed > equity + margin).
    const sized = BET_FRACTIONS.map((f) => {
      const b = round5(p * f);
      return { b, needed: b / (p + 2 * b) };
    }).filter((s) => s.needed >= eq + IMPLIED_MARGIN);
    if (sized.length === 0) continue;
    const chosen = sized[Math.floor(rng() * sized.length)]!;
    draw = d;
    pot = p;
    bet = chosen.b;
    immediateNeeded = chosen.needed;
    equity = eq;
  }

  // Defensive fallback: a canonical turn flush-draw spot facing a 3/4-pot bet.
  if (draw === null) {
    const deck = shuffle(makeDeck(), rng);
    draw = { hero: [deck[0]!, deck[1]!], board: deck.slice(2, 6), kind: "flush draw", outs: 9 };
    equity = 9 / TURN_UNSEEN;
    pot = 100;
    bet = 75;
    immediateNeeded = bet / (pot + 2 * bet);
  }

  // Choose implied winnings W so the call/fold is clear.
  const base = pot + 2 * bet;
  const W_CANDIDATES = [0, 0.5, 1, 1.75, 3, 5].map((m) => round5(pot * m));
  const clear = W_CANDIDATES.map((w) => {
    const eff = bet / (base + w);
    return { w, eff, gap: Math.abs(equity - eff) };
  }).filter((c) => c.gap >= IMPLIED_MARGIN);
  clear.sort((a, b) => a.gap - b.gap);
  const pool = clear.length > 0 ? clear : [{ w: round5(pot * 5), eff: bet / (base + round5(pot * 5)), gap: 1 }];
  const pick = Math.min(pool.length - 1, Math.floor((1 - difficulty) * (pool.length - 1) + rng() * 0.999));
  const { w: impliedWin, eff: effectiveNeeded } = pool[pool.length - 1 - pick] ?? pool[pool.length - 1]!;

  const shouldCall = equity >= effectiveNeeded;
  const choices: Choice[] = [{ label: "Call" }, { label: "Fold" }];
  const correctIndex = shouldCall ? 0 : 1;

  const eqPct = Math.round(equity * 100);
  const immPct = Math.round(immediateNeeded * 100);
  const effPct = Math.round(effectiveNeeded * 100);

  const prompt = [
    pc.bold("Implied Odds — Turn"),
    `${pc.bold("Hand:")}  ${colorCards(draw.hero)} ${pc.dim(`(${draw.kind}, ${draw.outs} outs)`)}`,
    `${pc.bold("Board:")} ${colorCards(draw.board)} ${pc.dim("(turn — one card to come)")}`,
    `Pot is ${pc.cyan(`$${pot}`)}; villain bets ${pc.cyan(`$${bet}`)}.`,
    `If you hit, you expect to win about ${pc.cyan(`$${impliedWin}`)} more on the river.`,
    "",
    "Call or fold?",
  ].join("\n");

  const question: Question = {
    concept: "implied-odds",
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
        `Your equity ≈ ${draw.outs} outs / ${TURN_UNSEEN} = ${pc.bold(`${eqPct}%`)}.`,
        `Immediate price = B / (P + 2B) = ${bet} / ${pot + 2 * bet} = ${pc.bold(`${immPct}%`)} — more than your ${eqPct}%, so pot odds alone say fold.`,
        impliedWin > 0
          ? `Add the $${impliedWin} you win when you hit: effective price = B / (P + 2B + W) = ${bet} / ${base + impliedWin} = ${pc.bold(`${effPct}%`)}.`
          : `There's nothing left to win behind (W = $0), so the effective price stays ${pc.bold(`${effPct}%`)}.`,
        shouldCall
          ? `${eqPct}% ≥ ${effPct}%, so the implied odds make it a ${pc.bold("Call")}.`
          : `${eqPct}% < ${effPct}%, the future money isn't enough — ${pc.bold("Fold")}.`,
        pc.dim("Implied odds only count chips you'll realistically win — deep stacks and a payoff-happy villain raise W; a draw to an obvious board lowers it."),
      ].join("\n");
    },
  };

  return {
    question,
    truth: {
      hero: draw.hero,
      board: draw.board,
      draw: draw.kind,
      outs: draw.outs,
      equity,
      pot,
      bet,
      immediateNeeded,
      impliedWin,
      effectiveNeeded,
      shouldCall,
    },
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

export const impliedOddsDrill: Drill = {
  concept: "implied-odds",
  name: "Implied Odds",
  generate(ctx: DrillContext): Question {
    return buildImpliedOddsQuestion(ctx.rng, ctx.difficulty).question;
  },
};
