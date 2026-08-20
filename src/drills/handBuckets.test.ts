import { describe, expect, it } from "vitest";

import { makeRng } from "../cards/card.js";
import { ARCHETYPES, rangeCombos } from "../poker/range.js";
import { callingCombos, riverEquityVsRange } from "../poker/river.js";
import {
  BLUFF_BLOCKER_MIN,
  BLUFF_EQ_TOTAL,
  BUCKETS,
  SDV_EQ_CALL,
  SDV_EQ_TOTAL,
  VALUE_EQ_CALL,
  buildHandBucketsQuestion,
  classifyBucket,
} from "./handBuckets.js";

describe("classifyBucket", () => {
  it("VALUE when eqCall clears the bar, even at the exact boundary", () => {
    expect(classifyBucket(0.6, VALUE_EQ_CALL, 2)).toBe("VALUE");
    expect(classifyBucket(0.9, 0.7, 0)).toBe("VALUE");
  });

  it("BLUFF when eqTotal is low and blockers clear the bar", () => {
    expect(classifyBucket(0.2, 0.1, BLUFF_BLOCKER_MIN)).toBe("BLUFF");
    expect(classifyBucket(BLUFF_EQ_TOTAL - 0.01, 0.1, 6)).toBe("BLUFF");
  });

  it("eqTotal 0.34 with blocker 3 is NOT a bluff (blocker below the bar) and falls through to GIVE UP", () => {
    expect(classifyBucket(0.34, 0.1, 3)).toBe("GIVE UP");
  });

  it("SHOWDOWN VALUE when eqTotal clears its bar and eqCall stays under it", () => {
    expect(classifyBucket(0.5, 0.3, 0)).toBe("SHOWDOWN VALUE");
    // eqTotal at the exact SDV boundary still counts (>= inclusive).
    expect(classifyBucket(SDV_EQ_TOTAL, 0.2, 0)).toBe("SHOWDOWN VALUE");
  });

  it("eqCall at the exact SDV boundary (0.45) does not qualify (< required), falls to GIVE UP", () => {
    expect(classifyBucket(0.5, SDV_EQ_CALL, 0)).toBe("GIVE UP");
  });

  it("GIVE UP when nothing clears any bar", () => {
    expect(classifyBucket(0.2, 0.1, 0)).toBe("GIVE UP");
  });

  it("a hand qualifying for both VALUE (high eqCall) and SDV's eqTotal bar returns VALUE, precedence wins", () => {
    // eqTotal clears SDV_EQ_TOTAL and eqCall clears VALUE_EQ_CALL: VALUE is
    // checked first and wins, even though eqCall also fails the SDV
    // condition's own "< SDV_EQ_CALL" clause (it can't do both at once).
    expect(classifyBucket(0.6, 0.6, 1)).toBe("VALUE");
  });
});

describe("buildHandBucketsQuestion", () => {
  const seeds = [1, 2, 3, 4, 5, 17, 42];

  it("produces a well-formed question graded from the engine, across fixed seeds", () => {
    for (const seed of seeds) {
      const rng = makeRng(seed);
      const difficulty = (seed % 11) / 10;
      const { question, truth } = buildHandBucketsQuestion(rng, difficulty);

      expect(question.choices.map((c) => c.label)).toEqual(BUCKETS);
      expect(question.correctIndex).toBe(BUCKETS.indexOf(truth.bucket));
      expect(classifyBucket(truth.eqTotal, truth.eqCall, truth.blocker)).toBe(truth.bucket);

      expect(truth.eqTotal).toBeGreaterThanOrEqual(0);
      expect(truth.eqTotal).toBeLessThanOrEqual(1);
      expect(truth.eqCall).toBeGreaterThanOrEqual(0);
      expect(truth.eqCall).toBeLessThanOrEqual(1);
      expect(truth.blocker).toBeGreaterThanOrEqual(0);

      expect(question.spotId).toBeTruthy();
      expect(question.tags).toBeDefined();
      expect(question.tags!.length).toBeGreaterThan(0);

      // Exactly one hand-class tag: the texture tags never collide with the
      // fixed set of hand-class labels heroHandClass returns.
      const HAND_CLASSES = [
        "two_pair_plus",
        "overpair",
        "top_pair_good_kicker",
        "top_pair_weak_kicker",
        "second_pair",
        "weak_pair",
        "busted_draw",
        "air",
      ];
      const handClassTags = question.tags!.filter((t) => HAND_CLASSES.includes(t));
      expect(handClassTags.length).toBe(1);
    }
  });

  it("recomputes truth.eqTotal and truth.eqCall independently from the engine (proves grading isn't hand-authored)", () => {
    for (const seed of seeds) {
      const rng = makeRng(seed);
      const difficulty = (seed % 11) / 10;
      const { truth } = buildHandBucketsQuestion(rng, difficulty);

      // Rebuild the same range from the stored archetypeId + hero + board
      // (nothing else is stored), then recompute eqTotal and eqCall directly
      // via riverEquityVsRange. This must match the truth exactly since
      // that's exactly how the drill derived it, no hand-authored numbers.
      const archetype = ARCHETYPES[truth.archetypeId]!;
      const dead = [...truth.hero, ...truth.board];
      const range = rangeCombos(archetype, truth.board, dead);
      const callRange = callingCombos(range, truth.board);

      const eqTotal = riverEquityVsRange(truth.hero, truth.board, range).equity;
      const eqCall = riverEquityVsRange(truth.hero, truth.board, callRange).equity;

      expect(eqTotal).toBeCloseTo(truth.eqTotal, 10);
      expect(eqCall).toBeCloseTo(truth.eqCall, 10);
    }
  });

  it("explain() on a wrong answer names the correct bucket and the derived percentages", () => {
    const { question, truth } = buildHandBucketsQuestion(makeRng(7), 0.5);
    const wrongIndex = (question.correctIndex + 1) % question.choices.length;
    const text = question.explain(wrongIndex);

    expect(text).toContain(truth.bucket);
    expect(text).toMatch(/Equity vs range \d+%, vs calls \d+%, blocks \d+ calling combos\./);
  });

  it("is deterministic: the same seed produces the same spotId twice", () => {
    const { question: q1 } = buildHandBucketsQuestion(makeRng(99), 0.4);
    const { question: q2 } = buildHandBucketsQuestion(makeRng(99), 0.4);
    expect(q1.spotId).toBe(q2.spotId);
    expect(q1.spotId).toBeTruthy();
  });
});
