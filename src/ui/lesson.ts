/**
 * Pure string builders for the daily course UI: the lesson read, the placement
 * result, and a course-progress summary. No prompting, no I/O — every function
 * returns a string, mirroring render.ts conventions (picocolors, never gate on
 * TTY).
 */

import pc from "picocolors";

import { LESSON_COUNT, type Lesson } from "../coach/curriculum.js";
import type { PlayerProfile } from "../coach/profile.js";

/** Soft-wrap a paragraph to `width` columns on word boundaries. */
function wrap(text: string, width = 72): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if (line === "") {
      line = w;
    } else if (line.length + 1 + w.length <= width) {
      line += ` ${w}`;
    } else {
      lines.push(line);
      line = w;
    }
  }
  if (line !== "") lines.push(line);
  return lines;
}

/** A simple filled/empty progress bar, e.g. `███████░░░  18/40`. */
export function renderCourseBar(done: number, total: number, width = 16): string {
  const frac = total === 0 ? 0 : Math.max(0, Math.min(1, done / total));
  const filled = Math.round(frac * width);
  const bar = pc.cyan("█".repeat(filled)) + pc.dim("░".repeat(width - filled));
  return `${bar}  ${pc.dim(`${done}/${total}`)}`;
}

/**
 * Render a lesson: header (Day N/40 · block · title), wrapped body paragraphs,
 * a takeaway callout, and a course progress bar. `isReview` tweaks the header
 * for re-reading a past lesson.
 */
export function renderLesson(lesson: Lesson, isReview = false): string {
  const lines: string[] = [];
  const tag = isReview ? pc.dim("(review) ") : "";
  lines.push(
    `${pc.bold(pc.cyan(`Day ${lesson.day}/${LESSON_COUNT}`))} ${pc.dim("·")} ${tag}${pc.magenta(lesson.block)}`,
  );
  lines.push(pc.bold(`  ${lesson.title}`));
  lines.push(pc.dim("─".repeat(54)));
  lines.push("");

  lesson.body.forEach((para, i) => {
    for (const l of wrap(para)) lines.push(l);
    if (i < lesson.body.length - 1) lines.push("");
  });

  lines.push("");
  lines.push(`${pc.yellow("▸ Key point:")} ${pc.bold(lesson.takeaway)}`);
  lines.push(pc.dim("─".repeat(54)));
  lines.push(renderCourseBar(lesson.day, LESSON_COUNT));
  return lines.join("\n");
}

/** Render the placement outcome: score and the lesson day it unlocked. */
export function renderPlacementResult(
  score: number,
  total: number,
  startDay: number,
  startTitle: string,
): string {
  const lines: string[] = [];
  lines.push(pc.bold(pc.cyan("── Placement complete ──")));
  lines.push(`${pc.bold("Score:")} ${score}/${total}`);
  if (startDay > 1) {
    lines.push(
      pc.green(`Nice — skipping you ahead to Day ${startDay}: "${startTitle}".`),
    );
    lines.push(
      pc.dim("Earlier lessons stay unlocked if you'd like to review them."),
    );
  } else {
    lines.push(pc.green(`Starting you from Day 1: "${startTitle}". Let's build the foundation.`));
  }
  lines.push(pc.dim("Drill difficulty has been calibrated to your level."));
  return lines.join("\n");
}

/** A compact course summary for the stats screen and splash. */
export function renderCourseProgress(profile: PlayerProfile, nextTitle: string | null): string {
  const c = profile.course;
  const lines: string[] = [];
  lines.push(pc.bold("── Daily Course ──"));
  if (!c.placementDone) {
    lines.push(pc.dim("Take the placement quiz to begin (menu → Daily lesson 📚)."));
    return lines.join("\n");
  }
  const done = c.highestCompleted;
  lines.push(renderCourseBar(done, LESSON_COUNT));
  lines.push(
    `${pc.bold("Course streak")} ${c.streak.current} (best ${c.streak.best})`,
  );
  if (nextTitle) {
    lines.push(`${pc.bold("Next up:")} Day ${done + 1} — ${nextTitle}`);
  } else {
    lines.push(pc.green("Course complete 🎉"));
  }
  return lines.join("\n");
}
