import { describe, expect, it } from "vitest";

import { emptyProfile, type PlayerProfile } from "./profile.js";
import { buildSessionReport, type AnswerRecord } from "./report.js";

const NOW = Date.parse("2024-01-10T12:00:00.000Z");

function profileWithStreak(current: number): PlayerProfile {
  const p = emptyProfile(NOW);
  p.streak.current = current;
  return p;
}

describe("buildSessionReport", () => {
  it("computes accuracy, avgMs, xpGained", () => {
    const answers: AnswerRecord[] = [
      { concept: "pot-odds", correct: true, ms: 1000 },
      { concept: "pot-odds", correct: false, ms: 3000 },
      { concept: "decision", correct: true, ms: 2000 },
    ];
    const r = buildSessionReport({
      answers,
      xpBefore: 100,
      xpAfter: 135,
      profileAfter: profileWithStreak(3),
    });
    expect(r.total).toBe(3);
    expect(r.correct).toBe(2);
    expect(r.accuracy).toBeCloseTo(2 / 3, 5);
    expect(r.avgMs).toBe(2000);
    expect(r.xpGained).toBe(35);
    expect(r.streakCurrent).toBe(3);
  });

  it("detects leveling up", () => {
    // L1 ends at 49, L2 at 50.
    const r = buildSessionReport({
      answers: [{ concept: "pot-odds", correct: true, ms: 1000 }],
      xpBefore: 40,
      xpAfter: 60,
      profileAfter: emptyProfile(NOW),
    });
    expect(r.levelBefore).toBe(1);
    expect(r.levelAfter).toBe(2);
    expect(r.leveledUp).toBe(true);
  });

  it("no level change -> leveledUp false", () => {
    const r = buildSessionReport({
      answers: [{ concept: "pot-odds", correct: true, ms: 1000 }],
      xpBefore: 10,
      xpAfter: 25,
      profileAfter: emptyProfile(NOW),
    });
    expect(r.leveledUp).toBe(false);
  });

  it("weakest = lowest session accuracy", () => {
    const answers: AnswerRecord[] = [
      { concept: "pot-odds", correct: true, ms: 1000 },
      { concept: "pot-odds", correct: true, ms: 1000 },
      { concept: "decision", correct: false, ms: 1000 },
      { concept: "decision", correct: true, ms: 1000 },
    ];
    const r = buildSessionReport({
      answers,
      xpBefore: 0,
      xpAfter: 0,
      profileAfter: emptyProfile(NOW),
    });
    expect(r.weakest).toBe("decision");
  });

  it("weakest tie-break -> most attempts", () => {
    // both 0% accuracy; preflop has more attempts.
    const answers: AnswerRecord[] = [
      { concept: "pot-odds", correct: false, ms: 1000 },
      { concept: "preflop", correct: false, ms: 1000 },
      { concept: "preflop", correct: false, ms: 1000 },
    ];
    const r = buildSessionReport({
      answers,
      xpBefore: 0,
      xpAfter: 0,
      profileAfter: emptyProfile(NOW),
    });
    expect(r.weakest).toBe("preflop");
  });

  it("bestStreakInSession is the longest consecutive correct run", () => {
    const answers: AnswerRecord[] = [
      { concept: "pot-odds", correct: true, ms: 1 },
      { concept: "pot-odds", correct: true, ms: 1 },
      { concept: "pot-odds", correct: false, ms: 1 },
      { concept: "pot-odds", correct: true, ms: 1 },
      { concept: "pot-odds", correct: true, ms: 1 },
      { concept: "pot-odds", correct: true, ms: 1 },
      { concept: "pot-odds", correct: false, ms: 1 },
    ];
    const r = buildSessionReport({
      answers,
      xpBefore: 0,
      xpAfter: 0,
      profileAfter: emptyProfile(NOW),
    });
    expect(r.bestStreakInSession).toBe(3);
  });

  it("perConcept only includes touched concepts, in first-seen order", () => {
    const answers: AnswerRecord[] = [
      { concept: "decision", correct: true, ms: 1000 },
      { concept: "pot-odds", correct: true, ms: 1000 },
    ];
    const r = buildSessionReport({
      answers,
      xpBefore: 0,
      xpAfter: 0,
      profileAfter: emptyProfile(NOW),
    });
    expect(r.perConcept.map((l) => l.concept)).toEqual(["decision", "pot-odds"]);
  });

  it("empty answers -> total 0, weakest null", () => {
    const r = buildSessionReport({
      answers: [],
      xpBefore: 0,
      xpAfter: 0,
      profileAfter: emptyProfile(NOW),
    });
    expect(r.total).toBe(0);
    expect(r.correct).toBe(0);
    expect(r.accuracy).toBe(0);
    expect(r.avgMs).toBe(0);
    expect(r.weakest).toBeNull();
    expect(r.bestStreakInSession).toBe(0);
    expect(r.perConcept).toEqual([]);
  });
});
