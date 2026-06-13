import { describe, expect, it } from "vitest";

import {
  applyPlacement,
  completeLesson,
  isCourseComplete,
  isTodaysLessonDone,
  LESSON_COUNT,
  nextLessonDay,
  placementToDifficulty,
  placementToStartDay,
} from "./course.js";
import { type CourseProgress, emptyProfile } from "./profile.js";

const DAY1 = Date.parse("2024-01-10T12:00:00.000Z"); // 2024-01-10
const DAY2 = Date.parse("2024-01-11T08:00:00.000Z"); // next day
const DAY4 = Date.parse("2024-01-13T08:00:00.000Z"); // gap

function freshCourse(): CourseProgress {
  return emptyProfile(DAY1).course;
}

describe("nextLessonDay / completeness", () => {
  it("starts at day 1 for a new course", () => {
    expect(nextLessonDay(freshCourse())).toBe(1);
    expect(isCourseComplete(freshCourse())).toBe(false);
  });

  it("is complete once highestCompleted reaches LESSON_COUNT", () => {
    const c = freshCourse();
    c.highestCompleted = LESSON_COUNT;
    expect(isCourseComplete(c)).toBe(true);
    expect(nextLessonDay(c)).toBe(LESSON_COUNT + 1);
  });
});

describe("isTodaysLessonDone", () => {
  it("is true only when lastLessonDayISO matches today", () => {
    const c = freshCourse();
    expect(isTodaysLessonDone(c, "2024-01-10")).toBe(false);
    c.lastLessonDayISO = "2024-01-10";
    expect(isTodaysLessonDone(c, "2024-01-10")).toBe(true);
    expect(isTodaysLessonDone(c, "2024-01-11")).toBe(false);
  });
});

describe("placement banded mappings", () => {
  it("are monotonic and bounded across 0..10", () => {
    const days = [];
    const diffs = [];
    for (let s = 0; s <= 10; s++) {
      days.push(placementToStartDay(s));
      diffs.push(placementToDifficulty(s));
    }
    // non-decreasing
    for (let i = 1; i < days.length; i++) {
      expect(days[i]!).toBeGreaterThanOrEqual(days[i - 1]!);
      expect(diffs[i]!).toBeGreaterThanOrEqual(diffs[i - 1]!);
    }
    // bounded
    expect(Math.min(...days)).toBe(1);
    expect(Math.max(...days)).toBeLessThanOrEqual(LESSON_COUNT);
    expect(Math.min(...diffs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...diffs)).toBeLessThanOrEqual(1);
  });

  it("lands a 7/10 in the preflop/odds region (mid course)", () => {
    expect(placementToStartDay(7)).toBe(14);
  });
});

describe("applyPlacement", () => {
  it("marks done, calibrates difficulty, and skips ahead", () => {
    const c = freshCourse();
    applyPlacement(c, 7, "2024-01-10");
    expect(c.placementDone).toBe(true);
    expect(c.baseDifficulty).toBe(placementToDifficulty(7));
    // start day 14 → 13 already completed (reviewable, not forced)
    expect(c.highestCompleted).toBe(13);
    expect(nextLessonDay(c)).toBe(14);
  });

  it("never moves the player backward", () => {
    const c = freshCourse();
    c.highestCompleted = 20;
    applyPlacement(c, 0, "2024-01-10"); // would map to start day 1
    expect(c.highestCompleted).toBe(20);
  });
});

describe("completeLesson", () => {
  it("advances the cursor and starts the streak at 1", () => {
    const c = freshCourse();
    completeLesson(c, DAY1);
    expect(c.highestCompleted).toBe(1);
    expect(c.streak).toEqual({ current: 1, best: 1 });
    expect(c.lastLessonDayISO).toBe("2024-01-10");
  });

  it("increments the streak on a consecutive day", () => {
    const c = freshCourse();
    completeLesson(c, DAY1);
    completeLesson(c, DAY2);
    expect(c.highestCompleted).toBe(2);
    expect(c.streak).toEqual({ current: 2, best: 2 });
  });

  it("resets the streak after a gap but keeps best", () => {
    const c = freshCourse();
    completeLesson(c, DAY1);
    completeLesson(c, DAY2); // current 2, best 2
    completeLesson(c, DAY4); // gap
    expect(c.streak.current).toBe(1);
    expect(c.streak.best).toBe(2);
    expect(c.highestCompleted).toBe(3);
  });
});
