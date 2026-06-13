/**
 * Player progress model, JSON persistence, and the core scoring mutations.
 *
 * Everything here is deterministic: functions that need "the current time" or a
 * file path take them as parameters rather than calling Date.now() / hardcoding
 * paths, so the whole module is unit-testable without mocks.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { CONCEPT_IDS, type ConceptId } from "./concepts.js";

export interface ConceptStat {
  attempts: number;
  correct: number;
  totalMs: number; // sum of answer times, for average speed
  recent: boolean[]; // most recent results, newest last, capped at RECENT_WINDOW
  lastSeenAt: number; // epoch ms, 0 if never
}

/** Best result on the current day's fixed daily challenge. */
export interface DailyRecord {
  dayISO: string; // "" if never played
  best: number; // best score (correct answers) achieved today
  played: number; // number of daily attempts today
}

/**
 * Progress through the guided daily course (see curriculum.ts / course.ts).
 * One new lesson per calendar day; past lessons stay re-reviewable.
 */
export interface CourseProgress {
  placementDone: boolean; // has the player taken the placement quiz?
  baseDifficulty: number; // 0..1, set by placement; drives lesson drill-checks
  highestCompleted: number; // 0..LESSON_COUNT; lessons 1..n are done & reviewable
  lastLessonDayISO: string; // "" if never; gates one-new-lesson-per-day
  streak: { current: number; best: number }; // course (habit) streak
}

export interface PlayerProfile {
  version: number; // = PROFILE_VERSION
  createdAt: number;
  xp: number;
  streak: { current: number; best: number; lastDayISO: string }; // "" if never
  concepts: Record<ConceptId, ConceptStat>;
  badges: string[]; // unlocked achievement ids (see achievements.ts)
  daily: DailyRecord;
  course: CourseProgress;
}

export const PROFILE_VERSION = 1;
export const RECENT_WINDOW = 20;

function emptyStat(): ConceptStat {
  return { attempts: 0, correct: 0, totalMs: 0, recent: [], lastSeenAt: 0 };
}

function emptyConcepts(): Record<ConceptId, ConceptStat> {
  const concepts = {} as Record<ConceptId, ConceptStat>;
  for (const id of CONCEPT_IDS) {
    concepts[id] = emptyStat();
  }
  return concepts;
}

/** A brand-new profile: all concepts zeroed, no xp, empty streak. */
export function emptyProfile(now: number): PlayerProfile {
  return {
    version: PROFILE_VERSION,
    createdAt: now,
    xp: 0,
    streak: { current: 0, best: 0, lastDayISO: "" },
    concepts: emptyConcepts(),
    badges: [],
    daily: { dayISO: "", best: 0, played: 0 },
    course: {
      placementDone: false,
      baseDifficulty: 0.4,
      highestCompleted: 0,
      lastLessonDayISO: "",
      streak: { current: 0, best: 0 },
    },
  };
}

/** Default on-disk location: ~/.poker-trainer/profile.json */
export function defaultProfilePath(): string {
  return path.join(os.homedir(), ".poker-trainer", "profile.json");
}

/** UTC calendar day as "YYYY-MM-DD". */
export function dayISO(epochMs: number): string {
  return new Date(epochMs).toISOString().slice(0, 10);
}

/** Day string for the calendar day before `dayStr` ("YYYY-MM-DD"). */
export function previousDayISO(dayStr: string): string {
  const ms = Date.parse(`${dayStr}T00:00:00.000Z`);
  return dayISO(ms - 24 * 60 * 60 * 1000);
}

/**
 * Read + parse the profile JSON. Never throws: if the file is missing,
 * unparseable, or has a missing/wrong version, returns a fresh emptyProfile.
 * On a valid load, backfills any concept keys added since the file was written
 * (forward-compat).
 */
export function loadProfile(filePath: string, now: number): PlayerProfile {
  let raw: string;
  try {
    raw = fs.readFileSync(filePath, "utf8");
  } catch {
    return emptyProfile(now);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return emptyProfile(now);
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    (parsed as { version?: unknown }).version !== PROFILE_VERSION
  ) {
    return emptyProfile(now);
  }

  const candidate = parsed as Partial<PlayerProfile>;
  const merged = emptyProfile(now);
  merged.version = PROFILE_VERSION;
  merged.createdAt = typeof candidate.createdAt === "number" ? candidate.createdAt : now;
  merged.xp = typeof candidate.xp === "number" ? candidate.xp : 0;
  if (candidate.streak) {
    merged.streak = {
      current: typeof candidate.streak.current === "number" ? candidate.streak.current : 0,
      best: typeof candidate.streak.best === "number" ? candidate.streak.best : 0,
      lastDayISO: typeof candidate.streak.lastDayISO === "string" ? candidate.streak.lastDayISO : "",
    };
  }

  // Backfill gamification fields added after v1 shipped (forward-compat).
  merged.badges = Array.isArray(candidate.badges)
    ? candidate.badges.filter((b): b is string => typeof b === "string")
    : [];
  if (candidate.daily && typeof candidate.daily === "object") {
    merged.daily = {
      dayISO: typeof candidate.daily.dayISO === "string" ? candidate.daily.dayISO : "",
      best: typeof candidate.daily.best === "number" ? candidate.daily.best : 0,
      played: typeof candidate.daily.played === "number" ? candidate.daily.played : 0,
    };
  }
  if (candidate.course && typeof candidate.course === "object") {
    const c = candidate.course;
    merged.course = {
      placementDone: typeof c.placementDone === "boolean" ? c.placementDone : false,
      baseDifficulty: typeof c.baseDifficulty === "number" ? c.baseDifficulty : 0.4,
      highestCompleted: typeof c.highestCompleted === "number" ? c.highestCompleted : 0,
      lastLessonDayISO: typeof c.lastLessonDayISO === "string" ? c.lastLessonDayISO : "",
      streak: {
        current: typeof c.streak?.current === "number" ? c.streak.current : 0,
        best: typeof c.streak?.best === "number" ? c.streak.best : 0,
      },
    };
  }

  // Backfill: keep any stored concept stats, fill in missing concept keys.
  const storedConcepts = (candidate.concepts ?? {}) as Partial<Record<ConceptId, ConceptStat>>;
  for (const id of CONCEPT_IDS) {
    const stored = storedConcepts[id];
    if (stored) {
      merged.concepts[id] = {
        attempts: typeof stored.attempts === "number" ? stored.attempts : 0,
        correct: typeof stored.correct === "number" ? stored.correct : 0,
        totalMs: typeof stored.totalMs === "number" ? stored.totalMs : 0,
        recent: Array.isArray(stored.recent) ? stored.recent.slice(-RECENT_WINDOW) : [],
        lastSeenAt: typeof stored.lastSeenAt === "number" ? stored.lastSeenAt : 0,
      };
    }
  }

  return merged;
}

/** Ensure the parent dir exists, then write the profile as pretty JSON. */
export function saveProfile(filePath: string, profile: PlayerProfile): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(profile, null, 2)}\n`, "utf8");
}

/**
 * Record one answer. Mutates `profile` in place and returns the xp gained.
 *
 * XP rule:
 *  - wrong answer: +0
 *  - correct answer: +10, plus a speed bonus of up to +5 for fast answers
 *    (`Math.max(0, 5 - Math.floor(ms / 1000))`): answer in <1s -> +5, scaling
 *    down to +0 at 5s+.
 *
 * Streak (uses `now`'s UTC calendar day):
 *  - already played today: current unchanged
 *  - last played yesterday: current + 1
 *  - any larger gap (or never): reset current to 1
 *  - best always tracks the max; lastDayISO set to today.
 */
export function recordAnswer(
  profile: PlayerProfile,
  concept: ConceptId,
  correct: boolean,
  ms: number,
  now: number,
): { xpGained: number } {
  const stat = profile.concepts[concept];
  stat.attempts += 1;
  if (correct) stat.correct += 1;
  stat.totalMs += ms;
  stat.recent.push(correct);
  if (stat.recent.length > RECENT_WINDOW) {
    stat.recent = stat.recent.slice(-RECENT_WINDOW);
  }
  stat.lastSeenAt = now;

  let xpGained = 0;
  if (correct) {
    const speedBonus = Math.max(0, 5 - Math.floor(ms / 1000));
    xpGained = 10 + speedBonus;
  }
  profile.xp += xpGained;

  const today = dayISO(now);
  const last = profile.streak.lastDayISO;
  if (last === today) {
    // already counted today; no change to current
  } else if (last !== "" && last === previousDayISO(today)) {
    profile.streak.current += 1;
  } else {
    profile.streak.current = 1;
  }
  profile.streak.best = Math.max(profile.streak.best, profile.streak.current);
  profile.streak.lastDayISO = today;

  return { xpGained };
}

/**
 * Level from total xp using `floor(sqrt(xp / 50)) + 1`.
 * Thresholds (xp needed to reach each level):
 *   L1 = 0, L2 = 50, L3 = 200, L4 = 450, L5 = 800, L6 = 1250, ...
 * i.e. level N starts at xp = 50 * (N - 1)^2.
 */
export function level(xp: number): number {
  return Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;
}

/** All-time accuracy (correct / attempts), 0 if no attempts. */
export function accuracy(stat: ConceptStat): number {
  return stat.attempts === 0 ? 0 : stat.correct / stat.attempts;
}

/** Accuracy over the recent[] window, 0 if empty. */
export function recentAccuracy(stat: ConceptStat): number {
  if (stat.recent.length === 0) return 0;
  const hits = stat.recent.reduce((n, r) => n + (r ? 1 : 0), 0);
  return hits / stat.recent.length;
}

/** Average answer time in ms (totalMs / attempts), 0 if none. */
export function avgMs(stat: ConceptStat): number {
  return stat.attempts === 0 ? 0 : stat.totalMs / stat.attempts;
}
