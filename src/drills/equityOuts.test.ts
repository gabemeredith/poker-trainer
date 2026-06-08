import { describe, it, expect } from "vitest";

import { makeRng } from "../cards/card.js";
import { outs } from "../poker/outs.js";
import { buildEquityOutsQuestion } from "./equityOuts.js";

describe("equityOuts drill", () => {
  it("invariants + matches engine outs across 200 seeds", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const rng = makeRng(seed);
      const difficulty = (seed % 11) / 10;
      const { question: q, truth } = buildEquityOutsQuestion(rng, difficulty);

      // Structural invariants.
      expect(q.choices.length).toBeGreaterThanOrEqual(2);
      expect(q.choices.length).toBeLessThanOrEqual(5);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThan(q.choices.length);
      expect(q.prompt.length).toBeGreaterThan(0);

      const labels = q.choices.map((c) => c.label);
      expect(new Set(labels).size).toBe(labels.length);

      // All choices are non-negative integers.
      for (const l of labels) {
        const n = Number(l);
        expect(Number.isInteger(n)).toBe(true);
        expect(n).toBeGreaterThanOrEqual(0);
      }

      for (let i = 0; i < q.choices.length; i++) {
        expect(q.explain(i).length).toBeGreaterThan(0);
      }

      // Truth's count matches the engine for the generated spot.
      const engine = outs(truth.hero, truth.flop, truth.villain);
      expect(truth.count).toBe(engine.count);

      // The correct choice equals the engine out count.
      expect(Number(q.choices[q.correctIndex]!.label)).toBe(engine.count);
    }
  });
});
