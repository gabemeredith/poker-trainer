/**
 * Adaptive selection: which concept to drill next, and how hard.
 *
 * Pure and deterministic given the rng — no clock is consulted here (recency
 * nudges would require a clock and hurt testability, so weighting is based on
 * exploration / accuracy / speed only).
 */

import type { ConceptId } from "./concepts.js";
import { avgMs, recentAccuracy, type PlayerProfile } from "./profile.js";

/** avgMs at/above which the slowness term saturates to its cap. */
const SLOW_MS_CAP = 8000;
/** Max additive weight contributed by slowness. */
const SLOW_WEIGHT_CAP = 0.5;

/**
 * Per-concept practice weight (always > 0 so every available concept can be
 * chosen). Components:
 *   - base 1 for everyone (nothing is starved),
 *   - unseen concepts (attempts === 0) get +1.5 to encourage exploration,
 *   - weak recent accuracy adds (1 - recentAccuracy) * 2,
 *   - slowness adds a small capped term: min(avgMs / SLOW_MS_CAP, 1) * 0.5.
 */
export function conceptWeights(
  profile: PlayerProfile,
  available: readonly ConceptId[],
): Record<ConceptId, number> {
  const weights = {} as Record<ConceptId, number>;
  for (const id of available) {
    const stat = profile.concepts[id];
    let w = 1;
    if (stat.attempts === 0) {
      w += 1.5;
    } else {
      w += (1 - recentAccuracy(stat)) * 2;
      const slowFrac = Math.min(avgMs(stat) / SLOW_MS_CAP, 1);
      w += slowFrac * SLOW_WEIGHT_CAP;
    }
    weights[id] = w;
  }
  return weights;
}

/**
 * Weighted-random choice among `available` using rng in [0,1). Deterministic
 * for a seeded rng. Falls back to the last available concept for floating-point
 * edge cases.
 */
export function chooseConcept(
  profile: PlayerProfile,
  available: readonly ConceptId[],
  rng: () => number,
): ConceptId {
  if (available.length === 0) {
    throw new Error("chooseConcept: `available` must be non-empty.");
  }
  const weights = conceptWeights(profile, available);
  let sum = 0;
  for (const id of available) sum += weights[id];

  let draw = rng() * sum;
  for (const id of available) {
    draw -= weights[id];
    if (draw < 0) return id;
  }
  return available[available.length - 1]!;
}

/**
 * Difficulty 0..1 for a concept's DrillContext: better recent accuracy means
 * feed harder questions, so difficulty = clamp(recentAccuracy, 0, 1). Unseen
 * concepts start at a moderate-easy 0.3.
 */
export function difficultyFor(profile: PlayerProfile, concept: ConceptId): number {
  const stat = profile.concepts[concept];
  if (stat.attempts === 0) return 0.3;
  const acc = recentAccuracy(stat);
  return Math.min(1, Math.max(0, acc));
}
