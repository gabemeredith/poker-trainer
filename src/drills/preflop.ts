/**
 * Preflop RFI (raise-first-in) drill (concept "preflop").
 *
 * Deal hero two cards from a random 6-max position; the player decides whether
 * to open-raise or fold. Correctness is membership of the hand's canonical grid
 * code in that position's expanded opening range.
 *
 * The RANGES below are standard, reasonably tight-to-loose 6-max RFI ranges
 * (approximate — real solver ranges vary by stack/rake). They get wider from UTG
 * through BTN, with SB a touch tighter than BTN.
 */

import pc from "picocolors";

import {
  type Card,
  cardLabel,
  makeDeck,
  shuffle,
} from "../cards/card.js";
import type { Choice, Drill, DrillContext, Question } from "../coach/drill.js";
import { expandRange, handNotation } from "./notation.js";

export type Position = "UTG" | "MP" | "CO" | "BTN" | "SB";

export const POSITIONS: readonly Position[] = ["UTG", "MP", "CO", "BTN", "SB"];

/** Standard (approximate) 6-max RFI ranges, tighter UTG → wider BTN. */
export const RANGES: Record<Position, string[]> = {
  UTG: ["77+", "ATs+", "KTs+", "QTs+", "JTs", "AQo+"],
  MP: ["66+", "A9s+", "KTs+", "QTs+", "JTs", "T9s", "AJo+", "KQo"],
  CO: [
    "22+", "A2s+", "K9s+", "Q9s+", "J9s+", "T9s", "98s",
    "ATo+", "KJo+", "QJo",
  ],
  BTN: [
    "22+", "A2s+", "K7s+", "Q8s+", "J8s+", "T8s+", "97s+", "86s+", "75s+",
    "65s", "54s",
    "A2o+", "K9o+", "Q9o+", "J9o+", "T9o",
  ],
  SB: [
    "22+", "A2s+", "K8s+", "Q9s+", "J9s+", "T9s",
    "A7o+", "KTo+", "QTo+", "JTo",
  ],
};

/** Pre-expanded range sets, computed once. */
const EXPANDED: Record<Position, Set<string>> = {
  UTG: expandRange(RANGES.UTG),
  MP: expandRange(RANGES.MP),
  CO: expandRange(RANGES.CO),
  BTN: expandRange(RANGES.BTN),
  SB: expandRange(RANGES.SB),
};

export interface PreflopTruth {
  position: Position;
  hero: Card[];
  notation: string;
  inRange: boolean;
}

/** Build a preflop RFI question plus its truth. */
export function buildPreflopQuestion(
  rng: () => number,
  _difficulty: number,
): { question: Question; truth: PreflopTruth } {
  const position = POSITIONS[Math.floor(rng() * POSITIONS.length)]!;
  const deck = shuffle(makeDeck(), rng);
  const hero = [deck[0]!, deck[1]!];
  const notation = handNotation(hero[0]!, hero[1]!);
  const inRange = EXPANDED[position].has(notation);

  const choices: Choice[] = [{ label: "Raise" }, { label: "Fold" }];
  const correctIndex = inRange ? 0 : 1;

  const handStr = hero.map(cardLabel).join(" ");
  const prompt = [
    pc.bold("Preflop RFI"),
    `You're first to act from ${pc.cyan(position)}.`,
    `${pc.bold("Hand:")} ${colorCards(hero)} (${notation})`,
    "",
    "Open-raise or fold?",
  ].join("\n");

  const question: Question = {
    concept: "preflop",
    prompt,
    choices,
    correctIndex,
    explain(chosenIndex: number): string {
      const lead =
        chosenIndex === correctIndex
          ? pc.green("Correct.")
          : `${pc.red("Not quite.")} The standard play is ${pc.bold(inRange ? "Raise" : "Fold")}.`;
      const verdict = inRange
        ? `${pc.bold(notation)} is in ${position}'s opening range — ${pc.bold("Raise")}.`
        : `${pc.bold(notation)} is outside ${position}'s opening range — ${pc.bold("Fold")}.`;
      return [
        lead,
        verdict,
        `${position} opens (approx): ${RANGES[position].join(", ")}.`,
        `Ranges widen from UTG (tightest) to BTN (widest); ${handStr} ${inRange ? "clears" : "misses"} the ${position} bar.`,
      ].join("\n");
    },
  };

  return { question, truth: { position, hero, notation, inRange } };
}

function colorCards(cards: readonly Card[]): string {
  return cards
    .map((c) =>
      c.suit === "h" || c.suit === "d" ? pc.red(cardLabel(c)) : pc.dim(cardLabel(c)),
    )
    .join(" ");
}

export const preflopDrill: Drill = {
  concept: "preflop",
  name: "Preflop Ranges",
  generate(ctx: DrillContext): Question {
    return buildPreflopQuestion(ctx.rng, ctx.difficulty).question;
  },
};
