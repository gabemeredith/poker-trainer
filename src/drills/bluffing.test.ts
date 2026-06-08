import { describe, expect, it } from "vitest";

import { makeRng } from "../cards/card.js";
import { BLUFF_MARGIN, buildBluffingQuestion } from "./bluffing.js";

describe("bluffing drill", () => {
  it("invariants + bluff iff fold equity clears B/(P+B), across 50 seeds", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const rng = makeRng(seed);
      const difficulty = (seed % 11) / 10;
      const { question: q, truth } = buildBluffingQuestion(rng, difficulty);

      expect(q.choices.map((c) => c.label)).toEqual(["Bluff (bet)", "Give up (check)"]);
      expect(q.correctIndex).toBe(truth.shouldBluff ? 0 : 1);
      for (let i = 0; i < q.choices.length; i++) {
        expect(q.explain(i).length).toBeGreaterThan(0);
      }

      // Fold equity needed = B / (P + B).
      expect(truth.needed).toBeCloseTo(truth.bet / (truth.pot + truth.bet), 10);
      expect(truth.shouldBluff).toBe(truth.foldFreq >= truth.needed);
      expect(Math.abs(truth.foldFreq - truth.needed)).toBeGreaterThanOrEqual(BLUFF_MARGIN);
    }
  });

  it("frames a no-showdown-value spot", () => {
    const { question } = buildBluffingQuestion(makeRng(3), 0.5);
    expect(question.prompt).toMatch(/no showdown value/);
    expect(question.prompt).toMatch(/folds about/);
  });
});
