import { describe, expect, it } from "vitest";

import { CONCEPT_IDS } from "./concepts.js";
import { isCorrect } from "./drill.js";
import {
  PLACEMENT_COUNT,
  PLACEMENT_QUESTIONS,
  scorePlacement,
} from "./placement.js";

const conceptSet = new Set<string>(CONCEPT_IDS);

describe("placement questions", () => {
  it("has a non-trivial set, all well-formed", () => {
    expect(PLACEMENT_QUESTIONS.length).toBe(PLACEMENT_COUNT);
    expect(PLACEMENT_COUNT).toBeGreaterThanOrEqual(8);
    for (const q of PLACEMENT_QUESTIONS) {
      expect(conceptSet.has(q.concept)).toBe(true);
      expect(q.choices.length).toBeGreaterThanOrEqual(2);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThan(q.choices.length);
      expect(q.prompt.trim().length).toBeGreaterThan(0);
      expect(q.explain(q.correctIndex).trim().length).toBeGreaterThan(0);
    }
  });

  it("spans several distinct concepts", () => {
    const used = new Set(PLACEMENT_QUESTIONS.map((q) => q.concept));
    expect(used.size).toBeGreaterThanOrEqual(5);
  });
});

describe("scorePlacement", () => {
  it("returns 0 when all answers are wrong", () => {
    const wrong = PLACEMENT_QUESTIONS.map((q) => (q.correctIndex + 1) % q.choices.length);
    expect(scorePlacement(wrong)).toBe(0);
  });

  it("returns the full count when all answers are correct", () => {
    const right = PLACEMENT_QUESTIONS.map((q) => q.correctIndex);
    expect(scorePlacement(right)).toBe(PLACEMENT_COUNT);
  });

  it("counts only the correct paired answers (monotonic)", () => {
    const right = PLACEMENT_QUESTIONS.map((q) => q.correctIndex);
    const oneWrong = [...right];
    oneWrong[0] = (PLACEMENT_QUESTIONS[0]!.correctIndex + 1) % PLACEMENT_QUESTIONS[0]!.choices.length;
    expect(scorePlacement(oneWrong)).toBe(PLACEMENT_COUNT - 1);
  });

  it("tolerates a short answer array", () => {
    expect(scorePlacement([])).toBe(0);
  });

  it("agrees with isCorrect on each question", () => {
    for (const q of PLACEMENT_QUESTIONS) {
      expect(isCorrect(q, q.correctIndex)).toBe(true);
    }
  });
});
