import { describe, it, expect } from "vitest";

import { makeRng } from "../cards/card.js";
import { buildPotOddsQuestion } from "./potOdds.js";

function stripAnsi(s: string): string {
  // eslint-disable-next-line no-control-regex
  return s.replace(/\[[0-9;]*m/g, "");
}

describe("potOdds drill", () => {
  it("invariants + self-consistency across 200 seeds", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const rng = makeRng(seed);
      const difficulty = (seed % 11) / 10; // vary 0..1
      const { question: q, truth } = buildPotOddsQuestion(rng, difficulty);

      // Structural invariants.
      expect(q.choices.length).toBeGreaterThanOrEqual(2);
      expect(q.choices.length).toBeLessThanOrEqual(5);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThan(q.choices.length);
      expect(q.prompt.length).toBeGreaterThan(0);

      // No duplicate labels.
      const labels = q.choices.map((c) => c.label);
      expect(new Set(labels).size).toBe(labels.length);

      // explain() works for every index.
      for (let i = 0; i < q.choices.length; i++) {
        expect(q.explain(i).length).toBeGreaterThan(0);
      }

      // Math: needed = B / (P + 2B).
      const expectedPct = Math.round(
        (truth.bet / (truth.pot + 2 * truth.bet)) * 100,
      );
      expect(truth.correctPct).toBe(expectedPct);

      // Correct choice label equals the expected rounded %.
      const correctLabel = stripAnsi(q.choices[q.correctIndex]!.label);
      expect(correctLabel).toBe(`${expectedPct}%`);

      // Exactly one choice equals the correct %.
      const matches = labels.filter((l) => stripAnsi(l) === `${expectedPct}%`);
      expect(matches.length).toBe(1);
    }
  });
});
