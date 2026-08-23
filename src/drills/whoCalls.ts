/**
 * "Who Calls?" drill (concept "who-calls").
 *
 * The realistic river skill: before you decide to bet or check, you have to
 * know who's still in your opponent's range after the money goes in. This
 * drill freezes a river node and has the player do that work by hand, split
 * into two separately-graded skills that are easy to conflate at the table:
 *
 *  1. Range accuracy: partition villain's full range into "calls a bet" vs
 *     "folds". Graded against `callingCombos` (river.ts's pinned model: value
 *     or a weak pair continues, busted draws and air give up) via a weighted
 *     Jaccard overlap on combo identity.
 *  2. Action consistency: given the range the *player themselves* built, is
 *     betting or checking actually the higher-EV play? This is the trap axis:
 *     you can read the range correctly and then bet into it anyway, or read
 *     it wrong and get bailed out by a good instinct. The two scores are never
 *     averaged together; a player needs to see both numbers separately to
 *     know which half of the skill is missing.
 *
 * `classGroups` breaks the range into human categories (value, weak pair,
 * busted draw, air) so the UI can offer a multiselect instead of asking the
 * player to click individual combos.
 */

import pc from "picocolors";

import { type Card, cardId, cardLabel, makeDeck, shuffle } from "../cards/card.js";
import type { Choice, Drill, DrillContext, Question } from "../coach/drill.js";
import { evaluate } from "../poker/evaluator.js";
import { ARCHETYPES, classifyCombo, rangeCombos } from "../poker/range.js";
import {
  betEv,
  boardTextureTags,
  callingCombos,
  heroHandClass,
  spotId as riverSpotId,
} from "../poker/river.js";

export interface WhoCallsSpot {
  hero: Card[];
  board: Card[];
  pot: number;
  bet: number;
  archetypeId: string;
  archetypeLabel: string;
  range: Card[][]; // villain's full range at the node
  modelCall: Card[][]; // callingCombos(range, board), the model's partition
}

const POTS = [60, 80, 100, 120, 150, 200];
/** Difficulty gates whether villain's range is a narrower story or just "wide". */
const HARD_ARCHETYPE_IDS = ["valueAndDraws", "weakAndDraws", "wide"];
/** Redeal this many times respecting difficulty before giving up and forcing "wide". */
const MAX_DIFFICULTY_ATTEMPTS = 50;
const MIN_RANGE_SIZE = 30;

function pickArchetypeId(rng: () => number, difficulty: number): string {
  if (rng() < difficulty) {
    return HARD_ARCHETYPE_IDS[Math.floor(rng() * HARD_ARCHETYPE_IDS.length)]!;
  }
  return "wide";
}

/**
 * Deal a fresh hero + 5-card river and put villain on a range, redealing
 * until the spot is actually interesting: a range with real body to it
 * (>= 30 combos) where some, but not all, of it continues against a bet. A
 * range that's entirely calls or entirely folds isn't a partition question.
 */
export function buildWhoCallsSpot(rng: () => number, difficulty: number): WhoCallsSpot {
  for (let attempt = 0; ; attempt++) {
    const deck = shuffle(makeDeck(), rng);
    const hero = [deck[0]!, deck[1]!];
    const board = deck.slice(2, 7);

    const archetypeId = attempt < MAX_DIFFICULTY_ATTEMPTS ? pickArchetypeId(rng, difficulty) : "wide";
    const archetype = ARCHETYPES[archetypeId]!;
    const dead = [...hero, ...board];
    const range = rangeCombos(archetype, board, dead);
    const modelCall = callingCombos(range, board);

    if (range.length >= MIN_RANGE_SIZE && modelCall.length > 0 && modelCall.length < range.length) {
      const pot = POTS[Math.floor(rng() * POTS.length)]!;
      const bet = Math.round(pot * (2 / 3));
      return {
        hero,
        board,
        pot,
        bet,
        archetypeId,
        archetypeLabel: archetype.label,
        range,
        modelCall,
      };
    }
  }
}

export interface ComboGroup {
  id: string;
  label: string;
  combos: Card[][];
}

/** Fixed display order; groups with zero combos are dropped. */
const GROUP_DEFS: { id: string; label: string }[] = [
  { id: "value", label: "Top pair or better" },
  { id: "weak_pair", label: "Second pair, weak pairs, underpairs" },
  { id: "draw", label: "Busted draws" },
  { id: "air", label: "Air and overcards" },
];

/**
 * Partition `spot.range` into UI-selectable groups by `classifyCombo` flags.
 * Every combo lands in exactly one bucket: value first, then weak pair, then
 * a busted draw (flush or straight draw that missed, since the river is
 * complete), and everything left over is air.
 */
export function classGroups(spot: WhoCallsSpot): ComboGroup[] {
  const buckets: Record<string, Card[][]> = { value: [], weak_pair: [], draw: [], air: [] };

  for (const combo of spot.range) {
    const c = classifyCombo(combo, spot.board);
    if (c.value) buckets.value!.push(combo);
    else if (c.weakPair) buckets.weak_pair!.push(combo);
    else if (c.flushDraw || c.straightDraw) buckets.draw!.push(combo);
    else buckets.air!.push(combo);
  }

  return GROUP_DEFS.filter((g) => buckets[g.id]!.length > 0).map((g) => ({
    id: g.id,
    label: g.label,
    combos: buckets[g.id]!,
  }));
}

/** Unordered key for a 2-card combo, for set membership by identity. */
function comboKey(combo: Card[]): string {
  return combo.map(cardId).sort((a, b) => a - b).join(",");
}

/**
 * Weighted Jaccard overlap between two combo sets, by combo identity:
 * |A ∩ B| / |A ∪ B|. Both empty is defined as a perfect match (1), since
 * "nobody calls" matching "nobody calls" is correct, not undefined.
 */
export function partitionScore(userCall: Card[][], modelCall: Card[][]): number {
  const a = new Set(userCall.map(comboKey));
  const b = new Set(modelCall.map(comboKey));
  if (a.size === 0 && b.size === 0) return 1;

  let intersection = 0;
  for (const key of a) {
    if (b.has(key)) intersection++;
  }
  const union = new Set([...a, ...b]).size;
  return intersection / union;
}

export interface WhoCallsReport {
  rangeScore: number; // axis 1, 0..1
  userEvBet: number;
  userEvCheck: number; // EVs vs the user's own partition (axis 2)
  userBestAction: "bet" | "check";
  consistent: boolean; // action === userBestAction
  modelEvBet: number;
  modelEvCheck: number; // ground truth vs modelCall
  modelBestAction: "bet" | "check";
  beatFoldPct: number; // of range combos hero beats at showdown, fraction that fold (not in modelCall)
  beatenCallPct: number; // of range combos that beat hero, fraction that call (in modelCall)
}

/** Ties resolve to "check": a coinflip EV doesn't justify putting more money in. */
function bestAction(evBet: number, evCheck: number): "bet" | "check" {
  return evBet > evCheck ? "bet" : "check";
}

export function gradeWhoCalls(
  spot: WhoCallsSpot,
  userCall: Card[][],
  action: "bet" | "check",
): WhoCallsReport {
  const rangeScore = partitionScore(userCall, spot.modelCall);

  const userEv = betEv(spot.hero, spot.board, spot.range, userCall, spot.pot, spot.bet);
  const modelEv = betEv(spot.hero, spot.board, spot.range, spot.modelCall, spot.pot, spot.bet);

  const userBestAction = bestAction(userEv.evBet, userEv.evCheck);
  const modelBestAction = bestAction(modelEv.evBet, modelEv.evCheck);

  const heroScore = evaluate([...spot.hero, ...spot.board]).score;
  const modelCallKeys = new Set(spot.modelCall.map(comboKey));

  let beatCount = 0;
  let beatFoldCount = 0;
  let beatenCount = 0;
  let beatenCallCount = 0;
  for (const combo of spot.range) {
    const comboScore = evaluate([...combo, ...spot.board]).score;
    if (heroScore > comboScore) {
      beatCount++;
      if (!modelCallKeys.has(comboKey(combo))) beatFoldCount++;
    } else if (heroScore < comboScore) {
      beatenCount++;
      if (modelCallKeys.has(comboKey(combo))) beatenCallCount++;
    }
    // Ties at showdown count as neither beat nor beaten.
  }

  return {
    rangeScore,
    userEvBet: userEv.evBet,
    userEvCheck: userEv.evCheck,
    userBestAction,
    consistent: action === userBestAction,
    modelEvBet: modelEv.evBet,
    modelEvCheck: modelEv.evCheck,
    modelBestAction,
    beatFoldPct: beatCount === 0 ? 0 : beatFoldCount / beatCount,
    beatenCallPct: beatenCount === 0 ? 0 : beatenCallCount / beatenCount,
  };
}

function fmtEv(n: number): string {
  return n >= 0 ? `+${n.toFixed(1)}` : n.toFixed(1);
}

function pct(n: number): string {
  return `${Math.round(n * 100)}%`;
}

/**
 * The feedback panel: two separately-reported axes (never averaged into one
 * score), the EV math that backs them up, and one closing line on whether the
 * chosen action actually matched the range the player built.
 */
export function renderWhoCallsPanel(
  report: WhoCallsReport,
  pot: number,
  bet: number,
  action: "bet" | "check",
): string {
  const lines = [
    `Range accuracy: ${pc.bold(pct(report.rangeScore))}`,
    `Of hands you BEAT:      ${pc.bold(pct(report.beatFoldPct))} fold`,
    `Of hands that BEAT you: ${pc.bold(pct(report.beatenCallPct))} call`,
    `EV(bet ${bet})  = ${pc.bold(fmtEv(report.modelEvBet))}   EV(check) = ${pc.bold(fmtEv(report.modelEvCheck))}   ` +
      `${pc.dim(`(vs your range: bet ${fmtEv(report.userEvBet)}, check ${fmtEv(report.userEvCheck)})`)}`,
    report.consistent
      ? pc.green(`Your ${action} matches your own range read.`)
      : `${pc.red(`Your ${action} contradicts the range you built.`)}`,
  ];
  return lines.join("\n");
}

// --- registry drill: multiple-choice fallback for adaptive sessions ---

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

/**
 * 4 unique percentage choices: the correct fold frequency plus 3 distractors
 * at +/-15 and +30, clamped to [5, 95] and nudged off collisions (same
 * approach as potOdds.ts).
 */
function buildFoldPctChoices(correctPct: number): number[] {
  const offsets = [-15, 15, 30];
  const pcts = new Set<number>([correctPct]);
  for (const offset of offsets) {
    let p = clamp(correctPct + offset, 5, 95);
    let guard = 0;
    while (pcts.has(p) && guard < 200) {
      p += offset < 0 ? -1 : 1;
      if (p < 5) p = 95;
      if (p > 95) p = 5;
      guard++;
    }
    pcts.add(p);
  }
  return [...pcts].sort((a, b) => a - b);
}

export const whoCallsDrill: Drill = {
  concept: "who-calls",
  name: "Who Calls?",
  generate(ctx: DrillContext): Question {
    const spot = buildWhoCallsSpot(ctx.rng, ctx.difficulty);
    const foldFreq = 1 - spot.modelCall.length / spot.range.length;
    const correctPct = Math.round(foldFreq * 100);

    const ordered = buildFoldPctChoices(correctPct);
    const choices: Choice[] = ordered.map((p) => ({ label: `${p}%` }));
    const correctIndex = ordered.indexOf(correctPct);

    const groups = classGroups(spot);
    const callGroups = groups.filter((g) => g.id === "value" || g.id === "weak_pair");
    const foldGroups = groups.filter((g) => g.id === "draw" || g.id === "air");

    const prompt = [
      pc.bold("Who Calls?"),
      `Board: ${spot.board.map(cardLabel).join(" ")}   You hold: ${spot.hero.map(cardLabel).join(" ")}`,
      pc.dim(`Villain read: ${spot.archetypeLabel} (${spot.range.length} combos).`),
      "",
      `You bet ${pc.cyan(`$${spot.bet}`)} into the ${pc.cyan(`$${spot.pot}`)} pot on this river. How much of villain's range folds?`,
    ].join("\n");

    const question: Question = {
      concept: "who-calls",
      prompt,
      choices,
      correctIndex,
      explain(): string {
        const callPart = callGroups.map((g) => `${g.label} (${g.combos.length})`).join(", ") || "nothing";
        const foldPart = foldGroups.map((g) => `${g.label} (${g.combos.length})`).join(", ") || "nothing";
        return [
          `Villain continues with pairs and better: ${callPart}.`,
          `Villain gives up busted draws and air: ${foldPart}.`,
          `That's ${correctPct}% of the range folding to your bet.`,
        ].join("\n");
      },
      spotId: riverSpotId(spot.hero, spot.board),
      tags: [...boardTextureTags(spot.board), heroHandClass(spot.hero, spot.board)],
    };

    return question;
  },
};
