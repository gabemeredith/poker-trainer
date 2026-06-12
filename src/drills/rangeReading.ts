/**
 * Range-reading drill (concept "range-reading").
 *
 * The skill villains never hand you for free: mapping an action + a player type
 * onto the *range* it represents. Each question describes a spot ("a nit finally
 * raises UTG", "a maniac opens the CO", "a reg 3-bets you") and asks which of
 * four ranges best fits. The explanation reveals the correct range painted on
 * the 13×13 grid, so you build a visual memory of how wide each spot really is.
 */

import pc from "picocolors";

import type { Choice, Drill, DrillContext, Question } from "../coach/drill.js";
import { renderRangeGrid } from "../ui/grid.js";
import { expandRange } from "./notation.js";

interface NamedRange {
  id: string;
  /** The choice label shown to the player (no width given away). */
  label: string;
  tokens: string[];
}

/** The candidate ranges questions are built from. */
export const RANGES: Record<string, NamedRange> = {
  nitUTG: {
    id: "nitUTG",
    label: "A nitty early-position range (big pairs, AK, AQ)",
    tokens: ["99+", "AQs+", "KQs", "AKo"],
  },
  stdUTG: {
    id: "stdUTG",
    label: "A standard early-position open",
    tokens: ["77+", "ATs+", "KTs+", "QTs+", "JTs", "AQo+"],
  },
  looseBTN: {
    id: "looseBTN",
    label: "A wide button-stealing range",
    tokens: [
      "22+", "A2s+", "K7s+", "Q8s+", "J8s+", "T8s+", "97s+", "86s+", "75s+",
      "65s", "54s", "A2o+", "K9o+", "Q9o+", "J9o+", "T9o",
    ],
  },
  threebetValue: {
    id: "threebetValue",
    label: "A 3-bet-for-value range (QQ+, AK)",
    tokens: ["QQ+", "AKs", "AKo"],
  },
  threebetLinear: {
    id: "threebetLinear",
    label: "A linear 3-bet range (strong but a little wider)",
    tokens: ["TT+", "AJs+", "KQs", "AQo+", "A5s"],
  },
  flatCall: {
    id: "flatCall",
    label: "A flat-calling range (pairs and suited connectors)",
    tokens: ["22+", "AJs", "KQs", "QJs", "JTs", "T9s", "98s", "87s", "76s"],
  },
  limpWeak: {
    id: "limpWeak",
    label: "A passive recreational limping range",
    tokens: ["22+", "A2s+", "K9s+", "Q9s+", "J9s+", "T9s", "98s", "A9o", "KJo", "QJo"],
  },
  maniac: {
    id: "maniac",
    label: "A maniac's any-two-that-looks-fun range",
    tokens: [
      "22+", "A2s+", "K2s+", "Q5s+", "J7s+", "T7s+", "96s+", "85s+", "74s+",
      "64s+", "53s+", "A2o+", "K7o+", "Q8o+", "J8o+", "T8o+", "98o",
    ],
  },
};

interface Scenario {
  id: string;
  setup: string;
  correct: string; // RANGES key
  distractors: string[]; // 3 RANGES keys
  note: string;
}

export const SCENARIOS: Scenario[] = [
  {
    id: "nit-utg",
    setup: "A rock who hasn't played a hand in an hour suddenly open-raises from UTG.",
    correct: "nitUTG",
    distractors: ["looseBTN", "maniac", "flatCall"],
    note: "Tight player + earliest position + finally acting = the top of the deck. Fold everything but your own premiums.",
  },
  {
    id: "loose-btn",
    setup: "It folds to a loose, aggressive player on the button, who open-raises to steal the blinds.",
    correct: "looseBTN",
    distractors: ["nitUTG", "threebetValue", "limpWeak"],
    note: "On the button with only two players left to act, good players open ~40–50% of hands — far wider than under the gun.",
  },
  {
    id: "3bet-value",
    setup: "You open UTG and a straightforward, tight player in the cutoff 3-bets you.",
    correct: "threebetValue",
    distractors: ["looseBTN", "flatCall", "maniac"],
    note: "A tight player re-raising into early-position strength is rarely bluffing — give them credit for premiums.",
  },
  {
    id: "3bet-linear",
    setup: "A solid, aggressive reg 3-bets your open from the small blind.",
    correct: "threebetLinear",
    distractors: ["limpWeak", "flatCall", "nitUTG"],
    note: "Good aggressive players widen their value 3-bets a touch and add a few suited wheel aces as bluffs.",
  },
  {
    id: "limp-weak",
    setup: "A passive recreational player open-limps from middle position.",
    correct: "limpWeak",
    distractors: ["threebetValue", "nitUTG", "looseBTN"],
    note: "Limping usually means 'I want to see a flop cheaply with something playable' — speculative suited hands, weak aces, small pairs.",
  },
  {
    id: "maniac-co",
    setup: "A maniac who's raised the last six hands opens again from the cutoff.",
    correct: "maniac",
    distractors: ["nitUTG", "threebetValue", "stdUTG"],
    note: "Against someone playing 60%+ of hands, your bluff-catchers and medium hands go way up in value — don't fold them like you would vs a nit.",
  },
  {
    id: "flat-bb",
    setup: "A thinking player flat-calls (just calls) your button open from the big blind.",
    correct: "flatCall",
    distractors: ["threebetValue", "maniac", "nitUTG"],
    note: "Premiums would usually 3-bet, so a flat caps the range at pairs, suited connectors and suited broadways that play well postflop.",
  },
];

/** Returns a new shuffled copy using the seeded rng (Fisher–Yates). */
function shuffleSeeded<T>(items: readonly T[], rng: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export interface RangeReadingTruth {
  scenario: Scenario;
  correctIndex: number;
  optionIds: string[];
}

/** Build a range-reading question plus its truth. */
export function buildRangeReadingQuestion(
  rng: () => number,
  _difficulty: number,
): { question: Question; truth: RangeReadingTruth } {
  const scenario = SCENARIOS[Math.floor(rng() * SCENARIOS.length)]!;
  const optionIds = shuffleSeeded([scenario.correct, ...scenario.distractors], rng);
  const correctIndex = optionIds.indexOf(scenario.correct);

  const choices: Choice[] = optionIds.map((id) => ({ label: RANGES[id]!.label }));

  const prompt = [
    pc.bold("Range Reading"),
    "",
    scenario.setup,
    "",
    "Which range best describes them?",
  ].join("\n");

  const question: Question = {
    concept: "range-reading",
    prompt,
    choices,
    correctIndex,
    explain(chosenIndex: number): string {
      const correctRange = RANGES[scenario.correct]!;
      const grid = renderRangeGrid(expandRange(correctRange.tokens), {
        title: `${correctRange.label}:`,
      });
      const lead =
        chosenIndex === correctIndex
          ? pc.green("Correct.")
          : `${pc.red("Not quite.")} The best fit is ${pc.bold(correctRange.label)}.`;
      const wrongNote =
        chosenIndex === correctIndex
          ? ""
          : `\nYou picked ${pc.dim(RANGES[optionIds[chosenIndex]!]!.label)}.`;
      return [lead + wrongNote, "", grid, "", scenario.note].join("\n");
    },
  };

  return { question, truth: { scenario, correctIndex, optionIds } };
}

export const rangeReadingDrill: Drill = {
  concept: "range-reading",
  name: "Range Reading",
  generate(ctx: DrillContext): Question {
    return buildRangeReadingQuestion(ctx.rng, ctx.difficulty).question;
  },
};
