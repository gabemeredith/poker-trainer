import { describe, it, expect } from "vitest";

import { makeRng } from "../cards/card.js";
import {
  buildDecisionQuestion,
  DECISION_MARGIN,
} from "./decision.js";

describe("decision drill", () => {
  // Equity is Monte Carlo, so keep the seed count modest to stay fast while
  // still exercising many distinct spots.
  it("invariants + decision matches equity vs needed across 60 seeds", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const rng = makeRng(seed);
      const difficulty = (seed % 11) / 10;
      const { question: q, truth } = buildDecisionQuestion(rng, difficulty);

      // Structural invariants.
      expect(q.choices.map((c) => c.label)).toEqual(["Call", "Fold"]);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThan(q.choices.length);
      expect(q.prompt.length).toBeGreaterThan(0);

      for (let i = 0; i < q.choices.length; i++) {
        expect(q.explain(i).length).toBeGreaterThan(0);
      }

      // Truth self-consistency.
      const expectedCall = truth.trueEquity >= truth.needed;
      expect(truth.shouldCall).toBe(expectedCall);
      expect(q.correctIndex).toBe(expectedCall ? 0 : 1);

      // needed = B / (P + 2B).
      const needed = truth.bet / (truth.pot + 2 * truth.bet);
      expect(truth.needed).toBeCloseTo(needed, 10);

      // Clear-decision margin invariant (resampling should have found a clear
      // spot within the attempt cap; we assert it holds).
      expect(Math.abs(truth.trueEquity - truth.needed)).toBeGreaterThanOrEqual(
        DECISION_MARGIN,
      );
    }
  });
});
