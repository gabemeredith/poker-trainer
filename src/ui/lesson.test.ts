import { describe, expect, it } from "vitest";

import { lessonForDay } from "../coach/curriculum.js";
import { applyPlacement, completeLesson } from "../coach/course.js";
import { emptyProfile } from "../coach/profile.js";
import {
  renderCourseBar,
  renderCourseProgress,
  renderLesson,
  renderPlacementResult,
} from "./lesson.js";

// Strip ANSI color so assertions match on plain text.
// eslint-disable-next-line no-control-regex
const strip = (s: string) => s.replace(/\[[0-9;]*m/g, "");

const NOW = Date.parse("2024-01-10T12:00:00.000Z");

describe("renderLesson", () => {
  it("shows the day header, title, takeaway, and progress", () => {
    const lesson = lessonForDay(7)!;
    const out = strip(renderLesson(lesson));
    expect(out).toContain("Day 7/40");
    expect(out).toContain(lesson.title);
    expect(out).toContain(lesson.takeaway);
    expect(out).toContain("Key point");
    expect(out).toContain("7/40");
  });

  it("marks a review render", () => {
    const out = strip(renderLesson(lessonForDay(1)!, true));
    expect(out).toContain("(review)");
  });
});

describe("renderCourseBar", () => {
  it("renders the done/total count", () => {
    expect(strip(renderCourseBar(18, 40))).toContain("18/40");
  });
});

describe("renderPlacementResult", () => {
  it("mentions a skip-ahead when starting past day 1", () => {
    const out = strip(renderPlacementResult(7, 10, 14, "Pot Odds, Fast"));
    expect(out).toContain("7/10");
    expect(out).toContain("Day 14");
    expect(out).toContain("Pot Odds, Fast");
  });

  it("frames a day-1 start as building the foundation", () => {
    const out = strip(renderPlacementResult(1, 10, 1, "Hand Rankings Refresher"));
    expect(out).toContain("Day 1");
  });
});

describe("renderCourseProgress", () => {
  it("prompts placement before the course starts", () => {
    const p = emptyProfile(NOW);
    const out = strip(renderCourseProgress(p, null));
    expect(out.toLowerCase()).toContain("placement");
  });

  it("shows streak and next lesson once underway", () => {
    const p = emptyProfile(NOW);
    applyPlacement(p.course, 0, "2024-01-10");
    completeLesson(p.course, NOW);
    const next = lessonForDay(p.course.highestCompleted + 1)!;
    const out = strip(renderCourseProgress(p, next.title));
    expect(out).toContain("Course streak 1");
    expect(out).toContain(next.title);
  });
});
