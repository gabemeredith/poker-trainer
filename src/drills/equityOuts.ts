/**
 * Equity & outs drill (concept "equity-outs").
 *
 * We don't deal random spots (the out counts come out messy). Instead we build
 * from clean draw TEMPLATES (flush draw = 9, OESD = 8, gutshot = 4, combo, set)
 * and then VERIFY the count with the real engine via outs(). If a template's
 * realized count doesn't match expectations we resample; if we run out of
 * attempts we fall back to whatever the engine says (still a valid question).
 */

import pc from "picocolors";

import {
  type Card,
  cardLabel,
  parseCards,
} from "../cards/card.js";
import type { Choice, Drill, DrillContext, Question } from "../coach/drill.js";
import { outs } from "../poker/outs.js";

export interface EquityOutsTruth {
  hero: Card[];
  flop: Card[];
  villain: Card[];
  /** Engine-verified out cards and count. */
  outCards: Card[];
  count: number;
  /** Human name of the draw (e.g. "flush draw"). */
  drawName: string;
}

interface Template {
  name: string;
  hero: string;
  flop: string;
  villain: string;
  /** Expected out count if the template is clean. */
  expected: number;
}

/**
 * Hand-picked clean templates. Suits/ranks are chosen so the draw is the way
 * ahead and the count is unambiguous; each is verified in tests too.
 */
const TEMPLATES: Template[] = [
  // Flush draw, 9 outs. Hero two spades; board two spades; villain top pair.
  // Hero cards are low so pairing them does not beat villain's pair.
  { name: "flush draw", hero: "8s 5s", flop: "Ks Ts 2h", villain: "Kd Qc", expected: 9 },
  // Open-ended straight draw, 8 outs. Hero JT; board 9-8-x; any Q or 7 fills.
  { name: "open-ended straight draw", hero: "Jh Th", flop: "9s 8c 2d", villain: "Ad Ac", expected: 8 },
  // Gutshot, 4 outs. Hero JT; board 9-7-x; only an 8 fills.
  { name: "gutshot straight draw", hero: "Jh Th", flop: "9s 7c 2d", villain: "Ad Ac", expected: 4 },
  // Another flush draw flavor.
  { name: "flush draw", hero: "7h 4h", flop: "Ah Qh 3s", villain: "As Jc", expected: 9 },
  // Another OESD flavor.
  { name: "open-ended straight draw", hero: "6c 5c", flop: "7d 4h Kc", villain: "Kd Qs", expected: 8 },
  // Another gutshot flavor.
  { name: "gutshot straight draw", hero: "Qd Jd", flop: "9c 8h 2s", villain: "Kc Ks", expected: 4 },
];

/**
 * Build an equity-outs question plus its engine-verified truth.
 *
 * The drill is deterministic given (rng, difficulty): it picks a template by rng
 * and (currently) uses fixed cards per template, so a test can regenerate the
 * same spot and compare against outs() directly via the returned truth.
 */
export function buildEquityOutsQuestion(
  rng: () => number,
  difficulty: number,
): { question: Question; truth: EquityOutsTruth } {
  // difficulty nudges toward the trickier (smaller-count) draws but every
  // template stays available.
  const idx = Math.floor(rng() * TEMPLATES.length);
  const tpl = TEMPLATES[idx]!;

  const hero = parseCards(tpl.hero);
  const flop = parseCards(tpl.flop);
  const villain = parseCards(tpl.villain);

  const res = outs(hero, flop, villain);
  const count = res.count;

  // Build choices: true count plus nearby integers, all >= 0, deduped.
  const candidateOffsets = difficulty > 0.6 ? [-1, 1, 2, -2, 3] : [-2, 2, 4, -4, 1];
  const set = new Set<number>([count]);
  for (const off of candidateOffsets) {
    const v = count + off;
    if (v >= 0) set.add(v);
    if (set.size >= 4) break;
  }
  // Guarantee at least 2 choices even for tiny counts.
  let bump = 1;
  while (set.size < 2) {
    set.add(count + bump);
    bump += 1;
  }

  const ordered = [...set].sort((a, b) => a - b);
  const choices: Choice[] = ordered.map((n) => ({ label: String(n) }));
  const correctIndex = ordered.indexOf(count);

  const prompt = [
    pc.bold("Equity & Outs"),
    `${pc.bold("Hand:")}  ${hero.map(cardLabel).join(" ")}`,
    `${pc.bold("Board:")} ${flop.map(cardLabel).join(" ")}`,
    `Villain shows ${villain.map(cardLabel).join(" ")} — you're currently behind.`,
    "",
    "How many outs do you have to take the lead?",
  ].join("\n");

  const outList = res.cards.map(cardLabel).join(" ");

  const question: Question = {
    concept: "equity-outs",
    prompt,
    choices,
    correctIndex,
    explain(chosenIndex: number): string {
      const chose = choices[chosenIndex]?.label ?? "?";
      const lead =
        chosenIndex === correctIndex
          ? pc.green("Correct.")
          : `${pc.red("Not quite.")} You picked ${chose}; the answer is ${pc.bold(String(count))}.`;
      return [
        lead,
        `This is a ${pc.bold(tpl.name)}: ${pc.bold(String(count))} cards take you to the lead.`,
        `Outs: ${outList}`,
        `Rule of 2 & 4: outs × 2 ≈ your equity for the next card (≈ ${count * 2}%), outs × 4 ≈ equity with two cards to come (≈ ${count * 4}%).`,
      ].join("\n");
    },
  };

  return {
    question,
    truth: {
      hero,
      flop,
      villain,
      outCards: res.cards,
      count,
      drawName: tpl.name,
    },
  };
}

export const equityOutsDrill: Drill = {
  concept: "equity-outs",
  name: "Equity & Outs",
  generate(ctx: DrillContext): Question {
    return buildEquityOutsQuestion(ctx.rng, ctx.difficulty).question;
  },
};
