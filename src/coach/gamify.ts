/**
 * Session "combo" scoring. A run of consecutive correct answers builds a
 * multiplier that boosts the XP each answer is worth, resetting the moment you
 * miss. Pure math here; the meter rendering lives in the UI layer.
 *
 * Tiers (by current run length, counting the answer just given):
 *   1–2 correct → ×1   3–4 → ×2   5–7 → ×3   8+ → ×4
 */

/** Run-length thresholds and the multiplier each unlocks (highest first). */
const COMBO_TIERS: { at: number; mult: number }[] = [
  { at: 8, mult: 4 },
  { at: 5, mult: 3 },
  { at: 3, mult: 2 },
];

/** XP multiplier for a run of `runLength` consecutive correct answers. */
export function comboMultiplier(runLength: number): number {
  for (const tier of COMBO_TIERS) {
    if (runLength >= tier.at) return tier.mult;
  }
  return 1;
}

/**
 * Bonus XP (on top of the base award) for answering correctly at this point in a
 * combo. Zero at ×1; otherwise base·(mult−1) so total XP equals base·mult.
 */
export function comboBonusXp(baseXp: number, runLength: number): number {
  return baseXp * (comboMultiplier(runLength) - 1);
}

/**
 * Deterministic RNG seed for a calendar day's daily challenge. The same
 * "YYYY-MM-DD" always maps to the same seed, so the day's spots are reproducible.
 */
export function dailySeed(dayISO: string): number {
  const digits = dayISO.replace(/-/g, "");
  return Number.parseInt(digits, 10) || 1;
}

/** Run length at which the next correct answer raises the multiplier, or null at the top tier. */
export function nextComboThreshold(runLength: number): number | null {
  const current = comboMultiplier(runLength);
  // Tiers are highest-first; find the smallest `at` greater than runLength.
  const upcoming = [...COMBO_TIERS]
    .map((t) => t.at)
    .sort((a, b) => a - b)
    .find((at) => at > runLength && comboMultiplier(at) > current);
  return upcoming ?? null;
}
