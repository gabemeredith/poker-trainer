/**
 * Drill registry: maps every ConceptId to its Drill instance.
 */

import type { ConceptId } from "../coach/concepts.js";
import type { Drill, DrillRegistry } from "../coach/drill.js";
import { betSizingDrill } from "./betSizing.js";
import { blockersDrill } from "./blockers.js";
import { bluffCatchDrill } from "./bluffCatch.js";
import { bluffingDrill } from "./bluffing.js";
import { decisionDrill } from "./decision.js";
import { equityOutsDrill } from "./equityOuts.js";
import { handBucketsDrill } from "./handBuckets.js";
import { impliedOddsDrill } from "./impliedOdds.js";
import { potOddsDrill } from "./potOdds.js";
import { preflopDrill } from "./preflop.js";
import { rangeReadingDrill } from "./rangeReading.js";
import { whoCallsDrill } from "./whoCalls.js";

export const REGISTRY: DrillRegistry = {
  "pot-odds": potOddsDrill,
  "equity-outs": equityOutsDrill,
  decision: decisionDrill,
  preflop: preflopDrill,
  "bluff-catch": bluffCatchDrill,
  bluffing: bluffingDrill,
  "implied-odds": impliedOddsDrill,
  "bet-sizing": betSizingDrill,
  "range-reading": rangeReadingDrill,
  "hand-buckets": handBucketsDrill,
  "who-calls": whoCallsDrill,
  blockers: blockersDrill,
};

/** All drills as a flat list. */
export function listDrills(): Drill[] {
  return Object.values(REGISTRY) as Drill[];
}

export type { ConceptId };
