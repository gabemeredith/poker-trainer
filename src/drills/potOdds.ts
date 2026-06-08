/**
 * Pot-odds drill (concept "pot-odds").
 *
 * Canonical framing: "The pot is $P. Villain bets $B." You call $B to win the
 * $(P + B) that is now in the pot, risking your $B. The break-even equity to
 * call is therefore:
 *
 *     equity needed = B / (P + 2B)
 *
 * e.g. P=100, B=50 -> 50/200 = 25%.
 */

import pc from "picocolors";

import type { Choice, Drill, DrillContext, Question } from "../coach/drill.js";

/** The numeric truth behind a generated pot-odds question, for tests + explain. */
export interface PotOddsTruth {
  /** Pot before the bet. */
  pot: number;
  /** Villain's bet. */
  bet: number;
  /** Break-even equity needed to call, in [0,1]. */
  needed: number;
  /** The correct rounded percentage (integer). */
  correctPct: number;
}

/** Bet sizings as a fraction of the pot, easy -> tricky. */
const EASY_SIZINGS = [1 / 2, 1, 1 / 3, 2 / 3];
const HARD_SIZINGS = [0.4, 0.6, 0.75, 1.25, 1.5, 0.85];

function pickPot(rng: () => number, difficulty: number): number {
  // Easy: very round pots; harder: still round but a wider set.
  const easyPots = [100, 200, 50, 150];
  const hardPots = [120, 80, 90, 110, 160, 240, 75];
  const pool = rng() < difficulty ? hardPots : easyPots;
  return pool[Math.floor(rng() * pool.length)]!;
}

function pickBet(pot: number, rng: () => number, difficulty: number): number {
  const sizings = rng() < difficulty ? HARD_SIZINGS : EASY_SIZINGS;
  const frac = sizings[Math.floor(rng() * sizings.length)]!;
  // Round bet to a sensible increment: $5 on easy, $1 when tricky.
  const raw = pot * frac;
  const increment = rng() < difficulty ? 1 : 5;
  const bet = Math.max(increment, Math.round(raw / increment) * increment);
  return bet;
}

function neededEquity(pot: number, bet: number): number {
  return bet / (pot + 2 * bet);
}

function pctOf(x: number): number {
  return Math.round(x * 100);
}

/**
 * Build a pot-odds question plus its underlying truth. The drill's generate()
 * just returns `.question`; tests assert against `.truth`.
 */
export function buildPotOddsQuestion(
  rng: () => number,
  difficulty: number,
): { question: Question; truth: PotOddsTruth } {
  const pot = pickPot(rng, difficulty);
  const bet = pickBet(pot, rng, difficulty);
  const needed = neededEquity(pot, bet);
  const correctPct = pctOf(needed);

  // Common mistakes used as distractors.
  const distractorRaw = [
    bet / (pot + bet), // forgets own call is part of the pot you can win
    bet / pot, // bet-to-pot ratio
    (pot + bet) / (pot + 2 * bet), // inverted (what you're laid, not what you need)
  ];

  const pcts = new Set<number>([correctPct]);
  for (const d of distractorRaw) {
    let p = pctOf(d);
    // Nudge collisions away from the correct answer (and each other).
    while (pcts.has(p) || p < 1 || p > 99) {
      p += p < correctPct ? -1 : 1;
      if (p < 1) p = correctPct + 1;
      if (p > 99) p = correctPct - 1;
    }
    pcts.add(p);
  }

  // Order choices by ascending percentage for a clean display.
  const ordered = [...pcts].sort((a, b) => a - b);
  const choices: Choice[] = ordered.map((p) => ({ label: `${p}%` }));
  const correctIndex = ordered.indexOf(correctPct);

  const prompt = [
    pc.bold("Pot Odds"),
    `The pot is ${pc.cyan(`$${pot}`)}. Villain bets ${pc.cyan(`$${bet}`)}.`,
    `You can call ${pc.cyan(`$${bet}`)} to win the ${pc.cyan(`$${pot + bet}`)} already in the pot.`,
    "",
    "What equity do you need to call?",
  ].join("\n");

  const question: Question = {
    concept: "pot-odds",
    prompt,
    choices,
    correctIndex,
    explain(chosenIndex: number): string {
      const chose = choices[chosenIndex]?.label ?? "?";
      const correct = `${correctPct}%`;
      const callTotal = pot + 2 * bet;
      const ratio = (bet / (pot + bet)).toFixed(2);
      const lead =
        chosenIndex === correctIndex
          ? pc.green("Correct.")
          : `${pc.red("Not quite.")} You picked ${chose}; the answer is ${pc.bold(correct)}.`;
      return [
        lead,
        `Equity needed = B / (P + 2B) = ${bet} / (${pot} + 2·${bet}) = ${bet} / ${callTotal} = ${pc.bold(correct)}.`,
        `You risk $${bet} to win $${pot + bet}, so you're getting about ${pot + bet}:${bet} (≈ ${ratio} of the final pot is yours to win).`,
        "If your equity beats that number, calling is profitable.",
      ].join("\n");
    },
  };

  return { question, truth: { pot, bet, needed, correctPct } };
}

export const potOddsDrill: Drill = {
  concept: "pot-odds",
  name: "Pot Odds",
  generate(ctx: DrillContext): Question {
    return buildPotOddsQuestion(ctx.rng, ctx.difficulty).question;
  },
};
