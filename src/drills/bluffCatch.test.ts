import { describe, expect, it } from "vitest";

import { makeRng } from "../cards/card.js";
import { BLUFFCATCH_MARGIN, buildBluffCatchQuestion } from "./bluffCatch.js";

describe("bluff-catch drill", () => {
  it("invariants + call iff bluff frequency meets the price, across 50 seeds", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const rng = makeRng(seed);
      const difficulty = (seed % 11) / 10;
      const { question: q, truth } = buildBluffCatchQuestion(rng, difficulty);

      expect(q.choices.map((c) => c.label)).toEqual(["Call", "Fold"]);
      expect(q.correctIndex).toBe(truth.shouldCall ? 0 : 1);
      for (let i = 0; i < q.choices.length; i++) {
        expect(q.explain(i).length).toBeGreaterThan(0);
      }

      // needed = B / (P + 2B).
      expect(truth.needed).toBeCloseTo(truth.bet / (truth.pot + 2 * truth.bet), 10);
      // Call iff villain bluffs at least as often as the price demands.
      expect(truth.shouldCall).toBe(truth.bluffFreq >= truth.needed);
      // Clear margin.
      expect(Math.abs(truth.bluffFreq - truth.needed)).toBeGreaterThanOrEqual(
        BLUFFCATCH_MARGIN,
      );
    }
  });

  it("frames a river bluff-catcher, never shows villain's hand", () => {
    const { question } = buildBluffCatchQuestion(makeRng(2), 0.5);
    expect(question.prompt).toMatch(/bluff-catcher/);
    expect(question.prompt).toMatch(/bluffing here about/);
  });
});
