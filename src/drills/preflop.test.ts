import { describe, it, expect } from "vitest";

import { makeRng } from "../cards/card.js";
import { buildPreflopQuestion, RANGES } from "./preflop.js";
import { expandRange, handNotation } from "./notation.js";

describe("preflop drill", () => {
  it("invariants + membership recomputed across 200 seeds", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const rng = makeRng(seed);
      const difficulty = (seed % 11) / 10;
      const { question: q, truth } = buildPreflopQuestion(rng, difficulty);

      // Structural invariants.
      expect(q.choices.map((c) => c.label)).toEqual(["Raise", "Fold"]);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThan(q.choices.length);
      expect(q.prompt.length).toBeGreaterThan(0);

      for (let i = 0; i < q.choices.length; i++) {
        expect(q.explain(i).length).toBeGreaterThan(0);
      }

      // Recompute membership independently.
      const expanded = expandRange(RANGES[truth.position]);
      const code = handNotation(truth.hero[0]!, truth.hero[1]!);
      expect(code).toBe(truth.notation);
      const inRange = expanded.has(code);
      expect(truth.inRange).toBe(inRange);
      expect(q.correctIndex).toBe(inRange ? 0 : 1);
    }
  });

  it("ranges widen UTG -> BTN", () => {
    const size = (pos: keyof typeof RANGES): number =>
      expandRange(RANGES[pos]).size;
    expect(size("UTG")).toBeLessThan(size("MP"));
    expect(size("MP")).toBeLessThan(size("CO"));
    expect(size("CO")).toBeLessThan(size("BTN"));
  });
});
