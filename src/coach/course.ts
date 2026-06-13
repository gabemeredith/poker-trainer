/**
 * Pure logic for the guided daily course: the one-lesson-per-day gate, the
 * habit streak, and how a placement score maps to a starting lesson and drill
 * difficulty. No I/O — every function takes what it needs (a CourseProgress,
 * "today" as an ISO day string) and returns data or mutates the passed object,
 * so the whole module is unit-testable without mocks. Mirrors the day-diff
 * streak logic in `recordAnswer` (profile.ts), reusing its day helpers.
 */

import { type CourseProgress, dayISO, previousDayISO } from "./profile.js";

/** Total lessons in the course; re-exported from the curriculum. */
export { LESSON_COUNT } from "./curriculum.js";
import { LESSON_COUNT } from "./curriculum.js";

/** The next un-learned lesson's day number (1-based). May exceed LESSON_COUNT when finished. */
export function nextLessonDay(course: CourseProgress): number {
  return course.highestCompleted + 1;
}

/** True once every lesson is completed. */
export function isCourseComplete(course: CourseProgress): boolean {
  return course.highestCompleted >= LESSON_COUNT;
}

/** True if the player already learned a (new) lesson on `todayISO`. */
export function isTodaysLessonDone(course: CourseProgress, todayISO: string): boolean {
  return course.lastLessonDayISO === todayISO;
}

/**
 * Map a placement score (0..total) to the lesson day the player starts on.
 * Banded so a "knows pot-odds" mid score lands in the preflop/odds blocks
 * rather than forcing a rules refresher. Higher score → later start.
 */
export function placementToStartDay(score: number): number {
  if (score <= 3) return 1; // Block 1 — foundations
  if (score <= 6) return 7; // Block 2 — preflop ranges
  if (score <= 8) return 14; // Block 3 — odds & equity
  return 21; // Block 4 — postflop / c-betting
}

/**
 * Map a placement score to a starting drill difficulty (0..1) for lesson checks.
 * Same bands as the start-day mapping; both rise monotonically with the score.
 */
export function placementToDifficulty(score: number): number {
  if (score <= 3) return 0.3;
  if (score <= 6) return 0.45;
  if (score <= 8) return 0.6;
  return 0.7;
}

/**
 * Apply a placement result. Sets `placementDone`, calibrates `baseDifficulty`,
 * and "skips ahead" by marking lessons before the start day as already
 * completed (so they're reviewable, not forced). Mutates and returns `course`.
 */
export function applyPlacement(
  course: CourseProgress,
  score: number,
  _todayISO: string,
): CourseProgress {
  const startDay = placementToStartDay(score);
  course.placementDone = true;
  course.baseDifficulty = placementToDifficulty(score);
  // Only ever skip forward — never undo lessons the player already finished.
  course.highestCompleted = Math.max(course.highestCompleted, startDay - 1);
  return course;
}

/**
 * Complete today's new lesson: advance the cursor by one, stamp the day, and
 * bump the course (habit) streak using the same consecutive-day rule as the
 * daily answer streak. Mutates and returns `course`.
 */
export function completeLesson(course: CourseProgress, now: number): CourseProgress {
  course.highestCompleted += 1;

  const today = dayISO(now);
  const last = course.lastLessonDayISO;
  if (last === today) {
    // already counted today; streak unchanged
  } else if (last !== "" && last === previousDayISO(today)) {
    course.streak.current += 1;
  } else {
    course.streak.current = 1;
  }
  course.streak.best = Math.max(course.streak.best, course.streak.current);
  course.lastLessonDayISO = today;
  return course;
}
