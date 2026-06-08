import { describe, expect, it } from "vitest";

import { makeRng } from "../cards/card.js";
import { IMPLIED_MARGIN, buildImpliedOddsQuestion } from "./impliedOdds.js";

describe("implied-odds drill", () => {
  it("invariants + implied-odds decision is consistent, across 50 seeds", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const rng = makeRng(seed);
      const difficulty = (seed % 11) / 10;
      const { question: q, truth } = buildImpliedOddsQuestion(rng, difficulty);

      expect(q.choices.map((c) => c.label)).toEqual(["Call", "Fold"]);
      expect(q.correctIndex).toBe(truth.shouldCall ? 0 : 1);
      for (let i = 0; i < q.choices.length; i++) {
        expect(q.explain(i).length).toBeGreaterThan(0);
      }

      // Immediate price beats hero's equity — pot odds alone fold.
      expect(truth.immediateNeeded).toBeGreaterThan(truth.equity);
      // Effective price folds in the implied winnings.
      const base = truth.pot + 2 * truth.bet;
      expect(truth.effectiveNeeded).toBeCloseTo(truth.bet / (base + truth.impliedWin), 10);
      // Decision matches equity vs the effective price, with a clear margin.
      expect(truth.shouldCall).toBe(truth.equity >= truth.effectiveNeeded);
      expect(Math.abs(truth.equity - truth.effectiveNeeded)).toBeGreaterThanOrEqual(
        IMPLIED_MARGIN,
      );
    }
  });

  it("produces a call when implied winnings are large enough", () => {
    // Search seeds for at least one +EV implied-odds call.
    let foundCall = false;
    for (let seed = 1; seed <= 50 && !foundCall; seed++) {
      foundCall = buildImpliedOddsQuestion(makeRng(seed), 0.5).truth.shouldCall;
    }
    expect(foundCall).toBe(true);
  });
});
