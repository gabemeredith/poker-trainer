import { describe, expect, it } from "vitest";

import { CONCEPT_IDS } from "./concepts.js";
import { LESSON_COUNT, LESSONS, type Lesson, lessonForDay } from "./curriculum.js";

const conceptSet = new Set<string>(CONCEPT_IDS);

describe("curriculum integrity", () => {
  it("has 40 lessons", () => {
    expect(LESSONS.length).toBe(40);
    expect(LESSON_COUNT).toBe(40);
  });

  it("numbers days 1..N sequentially", () => {
    LESSONS.forEach((lesson, i) => {
      expect(lesson.day).toBe(i + 1);
    });
  });

  it("gives every lesson a title, a block, body prose, and a takeaway", () => {
    for (const lesson of LESSONS) {
      expect(lesson.title.length).toBeGreaterThan(0);
      expect(lesson.block.length).toBeGreaterThan(0);
      expect(lesson.body.length).toBeGreaterThanOrEqual(1);
      for (const para of lesson.body) expect(para.trim().length).toBeGreaterThan(0);
      expect(lesson.takeaway.trim().length).toBeGreaterThan(0);
    }
  });

  it("gives every lesson 2–3 valid checks", () => {
    for (const lesson of LESSONS) {
      expect(lesson.checks.length).toBeGreaterThanOrEqual(2);
      expect(lesson.checks.length).toBeLessThanOrEqual(3);
      for (const check of lesson.checks) {
        expect(conceptSet.has(check.concept)).toBe(true);
        if (check.kind === "quiz") {
          expect(check.choices.length).toBeGreaterThanOrEqual(2);
          expect(check.correctIndex).toBeGreaterThanOrEqual(0);
          expect(check.correctIndex).toBeLessThan(check.choices.length);
          expect(check.prompt.trim().length).toBeGreaterThan(0);
          expect(check.explain.trim().length).toBeGreaterThan(0);
          // no duplicate choice labels
          expect(new Set(check.choices).size).toBe(check.choices.length);
        }
      }
    }
  });

  it("uses at least one real drill check across the curriculum", () => {
    const drillCount = LESSONS.flatMap((l) => l.checks).filter(
      (c) => c.kind === "drill",
    ).length;
    expect(drillCount).toBeGreaterThan(20);
  });
});

describe("lessonForDay", () => {
  it("returns the matching lesson for valid days", () => {
    const l = lessonForDay(7) as Lesson;
    expect(l.day).toBe(7);
  });

  it("returns undefined out of range", () => {
    expect(lessonForDay(0)).toBeUndefined();
    expect(lessonForDay(41)).toBeUndefined();
  });
});
