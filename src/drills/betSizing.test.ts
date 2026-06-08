import { describe, expect, it } from "vitest";

import { makeRng, parseCards } from "../cards/card.js";
import { SCENARIOS, SIZINGS, buildBetSizingQuestion } from "./betSizing.js";

describe("bet-sizing drill", () => {
  it("every scenario has valid cards and a valid correct index", () => {
    const ids = new Set<string>();
    for (const s of SCENARIOS) {
      expect(ids.has(s.id)).toBe(false); // unique ids
      ids.add(s.id);
      expect(parseCards(s.hero).length).toBe(2);
      const board = parseCards(s.board);
      expect(board.length).toBeGreaterThanOrEqual(3);
      expect(board.length).toBeLessThanOrEqual(5);
      expect(s.correct).toBeGreaterThanOrEqual(0);
      expect(s.correct).toBeLessThan(SIZINGS.length);
      expect(s.why.length).toBeGreaterThan(0);
    }
  });

  it("builds a well-formed question whose correctIndex matches the scenario", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { question: q, truth } = buildBetSizingQuestion(makeRng(seed), 0.5);
      expect(q.choices.map((c) => c.label)).toEqual([...SIZINGS]);
      expect(q.correctIndex).toBe(truth.correct);
      expect(q.prompt.length).toBeGreaterThan(0);
      for (let i = 0; i < q.choices.length; i++) {
        expect(q.explain(i).length).toBeGreaterThan(0);
      }
    }
  });
});
