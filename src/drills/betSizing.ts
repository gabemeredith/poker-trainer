/**
 * Bet-sizing drill (concept "bet-sizing").
 *
 * Sizing is the most situational decision in poker, so this drill is built from
 * curated scenarios rather than procedural deals: each one isolates a single
 * principle (polarize for value, charge draws, bet small for thin value, size
 * bluffs like value, bet big multiway) with a defensible "best" choice. The
 * player picks among four fixed sizings; the explanation states the principle.
 */

import pc from "picocolors";

import { type Card, parseCards } from "../cards/card.js";
import type { Choice, Drill, DrillContext, Question } from "../coach/drill.js";

/** The four sizing buckets, in order. Indices are the answer space. */
export const SIZINGS = ["33% pot (small)", "50% pot", "75% pot", "125% pot (overbet)"] as const;

export interface Scenario {
  id: string;
  hero: string; // card codes, e.g. "As Ks"
  board: string; // 3–5 card codes
  street: string;
  /** Context shown before the question. */
  setup: string;
  /** Index into SIZINGS of the best size. */
  correct: number;
  /** Teaching note for the explanation. */
  why: string;
}

export const SCENARIOS: Scenario[] = [
  {
    id: "polarize-nuts",
    hero: "As Ad",
    board: "Ah Kd 7s 2c 3h",
    street: "river",
    setup:
      "You have top set on a dry runout. Villain has called flop and turn — their range is capped at one pair (mostly Kx and bluff-catchers) and has no nut hands.",
    correct: 3,
    why: "When you're at the top of a polarized range against a capped, inelastic caller, overbet: a bluff-catcher calls $1 about as readily as it folds, so charge the maximum.",
  },
  {
    id: "charge-draws",
    hero: "Ks Kd",
    board: "Qh 9h 8s",
    street: "flop",
    setup:
      "You hold an overpair on a soaking-wet board — flush draws and open-enders everywhere. Villain peels with lots of draws.",
    correct: 2,
    why: "On a draw-heavy board your made hand needs protection. A big bet (≈¾ pot) makes draws pay a bad price and denies their equity; a small bet lets them realize it cheaply.",
  },
  {
    id: "thin-value-small",
    hero: "Ah Td",
    board: "Tc 6s 2d 4c Jh",
    street: "river",
    setup:
      "You have second pair (tens) for thin value. The only worse hands that can call are weak pairs and busted draws — anything you beat folds to pressure.",
    correct: 0,
    why: "For thin value, bet small. A big bet only folds out the worse hands you're targeting and gets called by better; a small bet keeps the hands you beat in the pot.",
  },
  {
    id: "bluff-like-value",
    hero: "9h 8h",
    board: "Ah Kd 5c 2s 3d",
    street: "river",
    setup:
      "Your flush draw bricked — you have no showdown value and decide to bluff. On this board you'd value-bet Ax for about ¾ pot.",
    correct: 2,
    why: "Size your bluffs the same as your value bets. Matching ¾ pot keeps your ranges balanced and maximizes fold equity; an odd small or huge size is easy to read and exploit.",
  },
  {
    id: "multiway-protect",
    hero: "Js Jc",
    board: "Td 8s 3h",
    street: "flop",
    setup:
      "Three players see the flop and you hold an overpair. More opponents means more hands that can draw out or already beat you.",
    correct: 2,
    why: "Multiway, size up. A bigger bet (≈¾ pot) thins the field and charges the extra draws; the small sizes you'd use heads-up let too many hands continue cheaply.",
  },
  {
    id: "dry-set-standard",
    hero: "7s 7d",
    board: "7h Ks 2c",
    street: "flop",
    setup:
      "You flop bottom set on a dry, static board (no flush or straight draws). Villain likely has a King or a pair.",
    correct: 1,
    why: "On a dry board there's little to protect against, so size to get called by worse: a moderate ½-pot keeps Kx and pairs in. Overbetting just folds out the hands paying you off.",
  },
  {
    id: "value-tpgk-wet",
    hero: "Ad Qd",
    board: "Qs Jh 9d",
    street: "flop",
    setup:
      "Top pair, top kicker on a connected, two-tone board with plenty of straight and flush draws against you.",
    correct: 2,
    why: "Strong but vulnerable — charge the draws. A ¾-pot bet makes flush and straight draws pay too much to continue, while a small bet hands them a cheap card.",
  },
  {
    id: "block-bet-river",
    hero: "Ks Qc",
    board: "Qd 8h 3s 5c 2d",
    street: "river",
    setup:
      "You have top pair on a board where most draws missed. You're out of position and want to realize showdown value cheaply while still getting a little value.",
    correct: 0,
    why: "A small block bet (≈⅓ pot) gets thin value from worse pairs and sets your own price, discouraging a big bluff-raise you'd hate to face out of position.",
  },
];

function colorCards(cards: readonly Card[]): string {
  return cards
    .map((c) => (c.suit === "h" || c.suit === "d" ? pc.red(labelOf(c)) : pc.dim(labelOf(c))))
    .join(" ");
}

function labelOf(card: Card): string {
  const RANK: Record<number, string> = {
    2: "2", 3: "3", 4: "4", 5: "5", 6: "6", 7: "7", 8: "8", 9: "9",
    10: "T", 11: "J", 12: "Q", 13: "K", 14: "A",
  };
  const SUIT: Record<string, string> = { c: "♣", d: "♦", h: "♥", s: "♠" };
  return `${RANK[card.rank]}${SUIT[card.suit]}`;
}

/** Build a bet-sizing question plus its truth (the chosen scenario). */
export function buildBetSizingQuestion(
  rng: () => number,
  _difficulty: number,
): { question: Question; truth: Scenario } {
  const scenario = SCENARIOS[Math.floor(rng() * SCENARIOS.length)]!;
  const hero = parseCards(scenario.hero);
  const board = parseCards(scenario.board);

  const choices: Choice[] = SIZINGS.map((label) => ({ label }));
  const correctIndex = scenario.correct;

  const prompt = [
    pc.bold("Bet Sizing"),
    `${pc.bold("Hand:")}  ${colorCards(hero)}`,
    `${pc.bold("Board:")} ${colorCards(board)} ${pc.dim(`(${scenario.street})`)}`,
    "",
    scenario.setup,
    "",
    "How much do you bet?",
  ].join("\n");

  const question: Question = {
    concept: "bet-sizing",
    prompt,
    choices,
    correctIndex,
    explain(chosenIndex: number): string {
      const lead =
        chosenIndex === correctIndex
          ? pc.green("Correct.")
          : `${pc.red("Not quite.")} The best size here is ${pc.bold(SIZINGS[correctIndex]!)}.`;
      return [lead, scenario.why].join("\n");
    },
  };

  return { question, truth: scenario };
}

export const betSizingDrill: Drill = {
  concept: "bet-sizing",
  name: "Bet Sizing",
  generate(ctx: DrillContext): Question {
    return buildBetSizingQuestion(ctx.rng, ctx.difficulty).question;
  },
};
