/**
 * Drill registry: maps every ConceptId to its Drill instance.
 */

import type { ConceptId } from "../coach/concepts.js";
import type { Drill, DrillRegistry } from "../coach/drill.js";
import { decisionDrill } from "./decision.js";
import { equityOutsDrill } from "./equityOuts.js";
import { potOddsDrill } from "./potOdds.js";
import { preflopDrill } from "./preflop.js";

export const REGISTRY: DrillRegistry = {
  "pot-odds": potOddsDrill,
  "equity-outs": equityOutsDrill,
  decision: decisionDrill,
  preflop: preflopDrill,
};

/** All drills as a flat list. */
export function listDrills(): Drill[] {
  return Object.values(REGISTRY) as Drill[];
}

export type { ConceptId };
