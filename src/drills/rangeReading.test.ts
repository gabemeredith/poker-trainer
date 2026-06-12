import { describe, expect, it } from "vitest";

import { makeRng } from "../cards/card.js";
import { RANGES, SCENARIOS, buildRangeReadingQuestion } from "./rangeReading.js";

describe("range-reading drill", () => {
  it("every scenario references real ranges with 4 distinct options", () => {
    for (const s of SCENARIOS) {
      expect(RANGES[s.correct]).toBeDefined();
      expect(s.distractors.length).toBe(3);
      const ids = new Set([s.correct, ...s.distractors]);
      expect(ids.size).toBe(4); // correct not duplicated among distractors
      for (const d of s.distractors) expect(RANGES[d]).toBeDefined();
    }
  });

  it("builds a 4-choice question whose correctIndex points at the right range", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { question: q, truth } = buildRangeReadingQuestion(makeRng(seed), 0.5);
      expect(q.choices.length).toBe(4);
      expect(q.correctIndex).toBe(truth.correctIndex);
      expect(truth.optionIds[truth.correctIndex]).toBe(truth.scenario.correct);
      expect(q.choices[q.correctIndex]!.label).toBe(RANGES[truth.scenario.correct]!.label);
    }
  });

  it("explanation reveals the grid and the teaching note", () => {
    const { question, truth } = buildRangeReadingQuestion(makeRng(3), 0.5);
    const explain = question.explain(question.correctIndex);
    expect(explain).toContain("% of hands"); // the grid footer
    expect(explain).toContain(truth.scenario.note);
  });

  it("the four options are shuffled across seeds (not always in the same slot)", () => {
    const firstLabels = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const { question } = buildRangeReadingQuestion(makeRng(seed), 0.5);
      firstLabels.add(question.choices[0]!.label);
    }
    expect(firstLabels.size).toBeGreaterThan(1);
  });
});
