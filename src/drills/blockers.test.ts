import { describe, expect, it } from "vitest";

import { makeRng, parseCards } from "../cards/card.js";
import { blockerScore } from "../poker/river.js";
import { AIR_EQ_MAX, buildBlockersQuestion } from "./blockers.js";

describe("blockers drill", () => {
  it("invariants across several seeds: 4 air candidates, distinct scores, strict argmax", () => {
    for (let seed = 1; seed <= 15; seed++) {
      const rng = makeRng(seed * 101);
      const difficulty = (seed % 5) / 4;
      const { question, truth } = buildBlockersQuestion(rng, difficulty);

      expect(truth.candidates.length).toBe(4);
      expect(question.choices.length).toBe(4);
      expect(truth.candidates.length).toBe(question.choices.length);

      // Every candidate is genuine air vs the full range.
      for (const c of truth.candidates) {
        expect(c.eqTotal).toBeLessThan(AIR_EQ_MAX);
      }

      // Scores are all distinct (guarantees an unambiguous best bluff).
      const scores = truth.candidates.map((c) => c.score);
      expect(new Set(scores).size).toBe(scores.length);

      // bestIndex is the strict argmax of score.
      const expectedBest = scores.indexOf(Math.max(...scores));
      expect(truth.bestIndex).toBe(expectedBest);
      expect(question.correctIndex).toBe(truth.bestIndex);

      // Analytics fields are populated.
      expect(question.spotId).toBeTruthy();
      expect(question.spotId).toContain("|");
      expect(question.tags).toBeDefined();
      expect(question.tags).toContain("air");
    }
  });

  it("stores blockerScore values that match a direct recomputation", () => {
    const { truth } = buildBlockersQuestion(makeRng(777), 0.5);
    const some = truth.candidates[0]!;
    const recomputed = blockerScore(some.hand, truth.callRange);
    expect(recomputed).toBe(some.score);

    // Sanity-check every candidate, not just the first.
    for (const c of truth.candidates) {
      expect(blockerScore(c.hand, truth.callRange)).toBe(c.score);
    }
  });

  it("explain() on a wrong answer shows all four scores and marks the best", () => {
    const { question, truth } = buildBlockersQuestion(makeRng(42), 0.3);
    const wrongIndex = truth.candidates.findIndex((_, i) => i !== truth.bestIndex);
    const text = question.explain(wrongIndex);

    expect(text).toMatch(/Not quite/);
    for (const c of truth.candidates) {
      expect(text).toContain(String(c.score));
    }
    expect(text).toContain("(best)");
    expect(text).toContain("(your pick)");
  });

  it("explain() on the right answer leads with Correct", () => {
    const { question, truth } = buildBlockersQuestion(makeRng(9), 0.7);
    const text = question.explain(truth.bestIndex);
    expect(text).toMatch(/Correct/);
  });

  it("is deterministic: the same seed produces the same board and best answer", () => {
    const a = buildBlockersQuestion(makeRng(2024), 0.6);
    const b = buildBlockersQuestion(makeRng(2024), 0.6);

    expect(a.truth.board.map((c) => `${c.rank}${c.suit}`)).toEqual(
      b.truth.board.map((c) => `${c.rank}${c.suit}`),
    );
    expect(a.truth.bestIndex).toBe(b.truth.bestIndex);
    expect(a.question.prompt).toBe(b.question.prompt);
  });

  it(
    "hand-constructed sanity check: an ace-blocker outscores a no-blocker on a concrete board",
    () => {
      // Board where top pair is ace-high: Ah 8c 4d 2s Ks would pair aces, so
      // instead use a board where Ax is simply top pair (no ace on board) and
      // most of villain's calling range is built around top pair with an ace.
      const board = parseCards("Kh 8c 4d 2s 9h");
      // Villain's calling range enumerates three top-pair combos that all
      // happen to use the literal Ah card (paired with three different
      // kickers), plus a couple of pocket pairs that also call. Card removal
      // is about the *specific* card, not the rank, so a candidate holding Ah
      // blocks exactly the combos built around that one physical card.
      const callRange = [
        parseCards("Ah Kd"),
        parseCards("Ah Kc"),
        parseCards("Ah Ks"),
        parseCards("Qc Qd"),
        parseCards("Jc Jd"),
      ];

      // Candidate A holds the literal Ah: blocks every combo built on it.
      const aceBlocker = parseCards("Ah 5c");
      // Candidate B holds neither an ace nor a king nor a queen/jack: blocks nothing.
      const noBlocker = parseCards("7d 6c");

      const aceScore = blockerScore(aceBlocker, callRange);
      const noScore = blockerScore(noBlocker, callRange);

      expect(aceScore).toBe(3); // the three Ax Kx combos
      expect(noScore).toBe(0);
      expect(aceScore).toBeGreaterThan(noScore);
    },
  );
});
