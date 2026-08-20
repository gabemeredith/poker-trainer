#!/usr/bin/env node
/**
 * poker-trainer CLI: an interactive, adaptive coach for NLHE poker math.
 *
 * Two modes:
 *   --demo   Non-interactive smoke test: one fixed-seed question per concept,
 *            printed with its choices, the correct index, and the explanation.
 *            Runs without a TTY (no @clack prompts).
 *   (none)   Interactive app via @clack/prompts.
 *
 * The CLI is deliberately thin — all real logic lives in tested modules.
 */

import {
  cancel,
  confirm,
  intro,
  isCancel,
  multiselect,
  outro,
  select,
} from "@clack/prompts";
import pc from "picocolors";

import { cardLabel, makeRng } from "./cards/card.js";
import {
  appendAttempt,
  defaultAttemptsPath,
  loadAttempts,
} from "./coach/attempts.js";
import {
  DEFAULT_SESSION,
  describeSession,
  parseSessionSpec,
  type SessionSegment,
} from "./coach/session.js";
import { buildHandBucketsQuestion } from "./drills/handBuckets.js";
import { handNotation } from "./drills/notation.js";
import {
  buildWhoCallsSpot,
  classGroups,
  gradeWhoCalls,
  renderWhoCallsPanel,
} from "./drills/whoCalls.js";
import {
  boardTextureTags,
  heroHandClass,
  spotId as riverSpotId,
} from "./poker/river.js";
import { countdown } from "./ui/countdown.js";
import { renderRangeGrid } from "./ui/grid.js";
import { renderAttemptStats } from "./ui/heatmap.js";
import { timedSelect } from "./ui/timedSelect.js";
import { checkBadges } from "./coach/achievements.js";
import {
  chooseConcept,
  difficultyFor,
} from "./coach/adaptive.js";
import {
  CONCEPTS,
  CONCEPT_IDS,
  type ConceptId,
} from "./coach/concepts.js";
import {
  applyPlacement,
  completeLesson,
  isCourseComplete,
  isTodaysLessonDone,
  nextLessonDay,
} from "./coach/course.js";
import {
  LESSON_COUNT,
  type LessonCheck,
  lessonForDay,
} from "./coach/curriculum.js";
import { isCorrect, type Question, staticQuestion } from "./coach/drill.js";
import { comboBonusXp, dailySeed } from "./coach/gamify.js";
import { PLACEMENT_COUNT, PLACEMENT_QUESTIONS } from "./coach/placement.js";
import {
  defaultProfilePath,
  emptyProfile,
  level,
  loadProfile,
  recordAnswer,
  saveProfile,
  type PlayerProfile,
} from "./coach/profile.js";
import {
  buildSessionReport,
  type AnswerRecord,
} from "./coach/report.js";
import { REGISTRY } from "./drills/index.js";
import { renderLesson, renderPlacementResult } from "./ui/lesson.js";
import {
  renderBadges,
  renderComboMeter,
  renderReport,
  renderStats,
} from "./ui/render.js";
import { renderSplash, type SplashStatus } from "./ui/splash.js";

/** UTC calendar day "YYYY-MM-DD" for the given epoch ms. */
function todayISO(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

const APP_NAME = "♠ poker-trainer ♥";

/** Snapshot of the player's progress for the splash greeting. */
function splashStatus(profile: PlayerProfile): SplashStatus {
  const attempts = CONCEPT_IDS.reduce(
    (sum, id) => sum + profile.concepts[id].attempts,
    0,
  );
  return {
    level: level(profile.xp),
    xp: profile.xp,
    streak: profile.streak.current,
    isNewPlayer: attempts === 0,
  };
}

// --- non-interactive demo --------------------------------------------------

function runDemo(): void {
  const rng = makeRng(1);
  console.log(APP_NAME);
  console.log("Demo mode: one question per concept (seed 1).\n");

  for (const concept of CONCEPT_IDS) {
    const q = REGISTRY[concept].generate({ rng, difficulty: 0.5 });
    console.log("============================================");
    console.log(`Concept: ${CONCEPTS[concept].name} (${concept})`);
    console.log("--------------------------------------------");
    console.log(q.prompt);
    console.log("");
    q.choices.forEach((c, i) => {
      const marker = i === q.correctIndex ? pc.green(" ✓") : "  ";
      console.log(`${marker} [${i}] ${c.label}`);
    });
    console.log("");
    console.log(`Correct index: ${q.correctIndex}`);
    console.log(q.explain(q.correctIndex));
    console.log("");
  }
}

// --- interactive helpers ---------------------------------------------------

/** True if a @clack prompt was cancelled (Ctrl-C). */
function cancelled(value: unknown): value is symbol {
  return isCancel(value);
}

/**
 * Persist one rep to the attempts log (the analytics substrate behind the
 * heatmap, focus-of-the-week, and future spaced repetition). Logging must
 * never break a session, so failures are swallowed.
 */
function logAttempt(
  concept: string,
  correct: boolean,
  ms: number,
  spotId?: string,
  tags?: readonly string[],
): void {
  try {
    appendAttempt(defaultAttemptsPath(), {
      at: Date.now(),
      concept,
      correct,
      ms,
      ...(spotId ? { spotId } : {}),
      ...(tags && tags.length > 0 ? { tags: [...tags] } : {}),
    });
  } catch {
    // best-effort only
  }
}

/**
 * Ask one ready-made question: render it, present choices, time the answer,
 * record it, show feedback. Used by every flow — adaptive sessions, the daily
 * challenge, the course lessons, and the placement quiz — so scoring is
 * identical everywhere. Returns the AnswerRecord, or null if cancelled.
 */
async function askQuestion(
  profile: PlayerProfile,
  q: Question,
): Promise<{ record: AnswerRecord; xpGained: number } | null> {
  console.log("");
  console.log(q.prompt);
  console.log("");

  const start = Date.now();
  const choice = await select({
    message: "Your answer:",
    options: q.choices.map((c, i) => ({ value: i, label: c.label })),
  });
  if (cancelled(choice)) {
    cancel("Cancelled.");
    return null;
  }
  const ms = Date.now() - start;
  const chosenIndex = choice as number;

  const correct = isCorrect(q, chosenIndex);
  const { xpGained } = recordAnswer(profile, q.concept, correct, ms, Date.now());
  logAttempt(q.concept, correct, ms, q.spotId, q.tags);

  if (correct) {
    console.log(pc.green(pc.bold("✓ Correct!")));
  } else {
    console.log(pc.red(pc.bold("✗ Incorrect.")));
  }
  console.log(q.explain(chosenIndex));

  return { record: { concept: q.concept, correct, ms }, xpGained };
}

/**
 * Generate one question for `concept` (at the adaptive or a fixed difficulty),
 * then ask it. Thin wrapper over askQuestion for the practice/session flows.
 */
async function runQuestion(
  profile: PlayerProfile,
  concept: ConceptId,
  rng: () => number,
  fixedDifficulty?: number,
): Promise<{ record: AnswerRecord; xpGained: number } | null> {
  const difficulty = fixedDifficulty ?? difficultyFor(profile, concept);
  const q = REGISTRY[concept].generate({ rng, difficulty });
  return askQuestion(profile, q);
}

/** Turn a lesson check into a ready Question — generate a drill or build a static quiz. */
function checkToQuestion(
  check: LessonCheck,
  rng: () => number,
  difficulty: number,
): Question {
  if (check.kind === "drill") {
    return REGISTRY[check.concept].generate({ rng, difficulty });
  }
  return staticQuestion({
    concept: check.concept,
    prompt: check.prompt,
    choices: check.choices,
    correctIndex: check.correctIndex,
    explain: check.explain,
  });
}

/**
 * Run a loop of `count` questions choosing concepts via `pickConcept`. Tracks
 * the in-session combo: a run of correct answers multiplies the XP each one is
 * worth, and the meter is printed after each answer. `fixedDifficulty` (used by
 * the daily challenge) overrides the adaptive difficulty when given.
 */
async function runLoop(
  profile: PlayerProfile,
  count: number,
  rng: () => number,
  pickConcept: () => ConceptId,
  fixedDifficulty?: number,
): Promise<AnswerRecord[]> {
  const answers: AnswerRecord[] = [];
  let run = 0; // consecutive correct answers
  for (let i = 0; i < count; i++) {
    console.log(pc.dim(`\n── Question ${i + 1} of ${count} ──`));
    const concept = pickConcept();
    const result = await runQuestion(profile, concept, rng, fixedDifficulty);
    if (result === null) break; // cancelled
    answers.push(result.record);

    if (result.record.correct) {
      run += 1;
      const bonus = comboBonusXp(result.xpGained, run);
      if (bonus > 0) {
        profile.xp += bonus;
        console.log(`${renderComboMeter(run)}  ${pc.green(`+${bonus} bonus XP`)}`);
      }
    } else {
      if (run >= 2) console.log(pc.dim("Combo broken."));
      run = 0;
    }
  }
  return answers;
}

/**
 * Save profile + print a session report and any newly-unlocked badges. Badges
 * are checked (and persisted) before saving so they survive across sessions.
 */
function finishSession(
  profile: PlayerProfile,
  path: string,
  answers: AnswerRecord[],
  xpBefore: number,
): void {
  if (answers.length === 0) {
    saveProfile(path, profile);
    return;
  }
  const report = buildSessionReport({
    answers,
    xpBefore,
    xpAfter: profile.xp,
    profileAfter: profile,
  });
  const newBadges = checkBadges(profile, report);
  saveProfile(path, profile);

  console.log("");
  console.log(renderReport(report));
  if (newBadges.length > 0) {
    console.log("");
    console.log(pc.bold(pc.yellow("🎉 Achievement unlocked!")));
    for (const b of newBadges) {
      console.log(`  ${b.icon}  ${pc.bold(b.name)} — ${pc.dim(b.description)}`);
    }
  }
}

async function quickSession(
  profile: PlayerProfile,
  path: string,
  rng: () => number,
): Promise<void> {
  const sizeChoice = await select({
    message: "How many questions?",
    options: [
      { value: 5, label: "5 (quick)" },
      { value: 10, label: "10" },
      { value: 20, label: "20 (long)" },
    ],
  });
  if (cancelled(sizeChoice)) {
    cancel("Cancelled.");
    return;
  }
  const count = sizeChoice as number;
  const xpBefore = profile.xp;
  const answers = await runLoop(profile, count, rng, () =>
    chooseConcept(profile, CONCEPT_IDS, rng),
  );
  finishSession(profile, path, answers, xpBefore);
}

async function practiceConcept(
  profile: PlayerProfile,
  path: string,
  rng: () => number,
): Promise<void> {
  const conceptChoice = await select({
    message: "Which concept?",
    options: CONCEPT_IDS.map((id) => ({
      value: id,
      label: CONCEPTS[id].name,
      hint: CONCEPTS[id].blurb,
    })),
  });
  if (cancelled(conceptChoice)) {
    cancel("Cancelled.");
    return;
  }
  const concept = conceptChoice as ConceptId;
  const xpBefore = profile.xp;
  const answers = await runLoop(profile, 10, rng, () => concept);
  finishSession(profile, path, answers, xpBefore);
}

/**
 * The daily challenge: a fixed 10-question set seeded from today's date, so the
 * same spots appear for everyone and can be replayed. Concepts are picked
 * uniformly and difficulty is fixed, keeping the run fully deterministic per day.
 */
async function dailyChallenge(
  profile: PlayerProfile,
  path: string,
  now: number,
): Promise<void> {
  const day = todayISO(now);
  if (profile.daily.dayISO !== day) {
    profile.daily = { dayISO: day, best: 0, played: 0 };
  }
  const dailyRng = makeRng(dailySeed(day));

  console.log("");
  console.log(pc.bold(`📅 Daily Challenge — ${day}`));
  console.log(
    pc.dim(`Best today: ${profile.daily.best}/10  ·  attempts: ${profile.daily.played}`),
  );

  const xpBefore = profile.xp;
  const answers = await runLoop(
    profile,
    10,
    dailyRng,
    () => CONCEPT_IDS[Math.floor(dailyRng() * CONCEPT_IDS.length)]!,
    0.5,
  );

  if (answers.length > 0) {
    const score = answers.filter((a) => a.correct).length;
    profile.daily.played += 1;
    const isBest = score > profile.daily.best;
    profile.daily.best = Math.max(profile.daily.best, score);
    console.log("");
    console.log(
      `${pc.bold(`Daily: ${score}/${answers.length}`)}  ${pc.dim("·")}  best today ${profile.daily.best}/10${
        isBest ? ` ${pc.green("(new best!)")}` : ""
      }`,
    );
  }
  finishSession(profile, path, answers, xpBefore);
}

// --- timed session + focused reps ------------------------------------------

/** Bucket reps give you this long per spot; no answer counts as a miss. */
const BUCKET_TIMER_MS = 5000;

/**
 * The session runner: chain drills as (concept, minutes) blocks with a
 * 3-second countdown between them. No menus, no config, just reps until each
 * block's clock runs out. This is the difference between "I have drills" and
 * "I have a session".
 */
async function runTimedSession(
  profile: PlayerProfile,
  path: string,
  rng: () => number,
  segments: readonly SessionSegment[],
): Promise<void> {
  console.log("");
  console.log(pc.bold(`⏱ Timed session: ${describeSession(segments)}`));
  const xpBefore = profile.xp;
  const answers: AnswerRecord[] = [];
  for (const seg of segments) {
    await countdown(3, `\n${CONCEPTS[seg.concept].name} for ${seg.minutes}m. Ready?`);
    const end = Date.now() + seg.minutes * 60_000;
    while (Date.now() < end) {
      const result = await runQuestion(profile, seg.concept, rng);
      if (result === null) {
        // Cancelled mid-block: keep what was answered and stop the session.
        finishSession(profile, path, answers, xpBefore);
        return;
      }
      answers.push(result.record);
    }
  }
  finishSession(profile, path, answers, xpBefore);
}

/**
 * Drill A, dedicated mode: three-bucket classification against a 5-second
 * clock. The timer is the point: the goal is a reflex, not deliberation, so
 * letting it expire auto-submits a miss.
 */
async function bucketReps(
  profile: PlayerProfile,
  path: string,
  rng: () => number,
): Promise<void> {
  const sizeChoice = await select({
    message: "How many reps?",
    options: [
      { value: 10, label: "10 (warm-up)" },
      { value: 25, label: "25" },
      { value: 50, label: "50 (grind)" },
    ],
  });
  if (cancelled(sizeChoice)) {
    cancel("Cancelled.");
    return;
  }
  const count = sizeChoice as number;
  console.log(pc.dim(`\n${BUCKET_TIMER_MS / 1000} seconds per spot. No answer counts as a miss.`));

  const xpBefore = profile.xp;
  const answers: AnswerRecord[] = [];
  const difficulty = difficultyFor(profile, "hand-buckets");
  for (let i = 0; i < count; i++) {
    const { question: q } = buildHandBucketsQuestion(rng, difficulty);
    console.log(pc.dim(`\n── Rep ${i + 1} of ${count} ──`));
    console.log("");
    console.log(q.prompt);
    console.log("");

    const start = Date.now();
    const idx = await timedSelect(
      "Your read:",
      q.choices.map((c) => ({ label: c.label })),
      BUCKET_TIMER_MS,
    );
    const ms = Math.min(Date.now() - start, BUCKET_TIMER_MS);

    const correct = idx !== null && isCorrect(q, idx);
    recordAnswer(profile, q.concept, correct, ms, Date.now());
    logAttempt(q.concept, correct, ms, q.spotId, q.tags);
    answers.push({ concept: q.concept, correct, ms });

    if (idx === null) {
      console.log(pc.red(pc.bold("⏱ Time's up, that counts as a miss.")));
      console.log(q.explain(q.choices.length)); // out-of-range index = "no pick"
    } else if (correct) {
      console.log(pc.green(pc.bold("✓ Correct!")));
      console.log(q.explain(idx));
    } else {
      console.log(pc.red(pc.bold("✗ Incorrect.")));
      console.log(q.explain(idx));
    }
  }
  finishSession(profile, path, answers, xpBefore);
}

/**
 * Drill B, dedicated mode: freeze a river node, show villain's range on the
 * 13x13 grid, and have the player build the calling range themselves, then
 * commit to bet or check. Graded on two axes that are never averaged: how
 * close the partition is to the model's, and whether the action is consistent
 * with the range the player themselves built. "Correct" (for XP and the
 * attempts log) is the consistency axis; building the right range and betting
 * anyway is the exact leak this drill exists to catch.
 */
async function whoCallsBuilder(
  profile: PlayerProfile,
  path: string,
  rng: () => number,
): Promise<void> {
  let again = true;
  while (again) {
    const difficulty = difficultyFor(profile, "who-calls");
    const spot = buildWhoCallsSpot(rng, difficulty);
    const codes = new Set(spot.range.map((c) => handNotation(c[0]!, c[1]!)));

    console.log("");
    console.log(pc.bold("Who calls?"));
    console.log(
      `Board: ${spot.board.map(cardLabel).join(" ")}   You hold: ${spot.hero
        .map(cardLabel)
        .join(" ")}`,
    );
    console.log(
      `Pot ${pc.cyan(`$${spot.pot}`)}. You are deciding whether to bet ${pc.cyan(
        `$${spot.bet}`,
      )}.`,
    );
    console.log(pc.dim(`Villain read: ${spot.archetypeLabel} (${spot.range.length} combos).`));
    console.log("");
    console.log(renderRangeGrid(codes, { title: "Villain's range on this river:" }));
    console.log("");

    const groups = classGroups(spot);
    const start = Date.now();
    const picked = await multiselect({
      message: `Which of these call a $${spot.bet} bet? (space toggles, enter locks in)`,
      options: groups.map((g, i) => ({
        value: i,
        label: `${g.label} (${g.combos.length} combos)`,
      })),
      required: false,
    });
    if (cancelled(picked)) {
      cancel("Cancelled.");
      return;
    }
    const userCall = (picked as number[]).flatMap((i) => groups[i]!.combos);

    const act = await select({
      message: "And your action?",
      options: [
        { value: "bet", label: `Bet $${spot.bet}` },
        { value: "check", label: "Check" },
      ],
    });
    if (cancelled(act)) {
      cancel("Cancelled.");
      return;
    }
    const ms = Date.now() - start;
    const action = act as "bet" | "check";

    const report = gradeWhoCalls(spot, userCall, action);
    console.log("");
    console.log(renderWhoCallsPanel(report, spot.pot, spot.bet, action));

    const correct = report.consistent;
    recordAnswer(profile, "who-calls", correct, ms, Date.now());
    logAttempt(
      "who-calls",
      correct,
      ms,
      riverSpotId(spot.hero, spot.board),
      [...boardTextureTags(spot.board), heroHandClass(spot.hero, spot.board)],
    );
    saveProfile(path, profile);

    const more = await confirm({ message: "Another spot?", initialValue: true });
    again = more === true;
  }
}

// --- daily course ----------------------------------------------------------

/** Dynamic label for the "Daily lesson" menu item, reflecting course state. */
function lessonMenuLabel(profile: PlayerProfile, now: number): string {
  const c = profile.course;
  if (!c.placementDone) return "Daily lesson 📚 (start here)";
  if (isCourseComplete(c)) return "Daily lesson 📚 (complete 🎉 — review)";
  if (isTodaysLessonDone(c, todayISO(now))) {
    return "Daily lesson 📚 (done today — review)";
  }
  return `Daily lesson 📚 (Day ${nextLessonDay(c)}/${LESSON_COUNT})`;
}

/**
 * Run a list of lesson checks via askQuestion, returning the answer records.
 * Stops early (and the caller can detect it) if the user cancels mid-way.
 */
async function runChecks(
  profile: PlayerProfile,
  checks: readonly LessonCheck[],
  rng: () => number,
  difficulty: number,
): Promise<AnswerRecord[]> {
  const answers: AnswerRecord[] = [];
  for (let i = 0; i < checks.length; i++) {
    console.log(pc.dim(`\n── Check ${i + 1} of ${checks.length} ──`));
    const q = checkToQuestion(checks[i]!, rng, difficulty);
    const res = await askQuestion(profile, q);
    if (res === null) break; // cancelled
    answers.push(res.record);
  }
  return answers;
}

/**
 * The placement quiz. Offers to take it (calibrate + skip ahead) or skip
 * straight to Day 1. Returns true if the player is now placed, false if they
 * cancelled out entirely. Mutates + saves `profile`.
 */
async function runPlacement(
  profile: PlayerProfile,
  path: string,
  now: number,
): Promise<boolean> {
  const choice = await select({
    message: "Take a quick placement quiz to skip ahead, or start from Day 1?",
    options: [
      { value: "take", label: `Take placement quiz (${PLACEMENT_COUNT} questions)` },
      { value: "skip", label: "Skip — start from Day 1" },
    ],
  });
  if (cancelled(choice)) {
    cancel("Cancelled.");
    return false;
  }

  if (choice === "skip") {
    profile.course.placementDone = true;
    saveProfile(path, profile);
    console.log(pc.dim("\nStarting from Day 1 at the default difficulty."));
    return true;
  }

  console.log(pc.bold(`\n📋 Placement quiz — ${PLACEMENT_COUNT} questions`));
  let correct = 0;
  for (let i = 0; i < PLACEMENT_QUESTIONS.length; i++) {
    console.log(pc.dim(`\n── Question ${i + 1} of ${PLACEMENT_COUNT} ──`));
    const res = await askQuestion(profile, PLACEMENT_QUESTIONS[i]!);
    if (res === null) return false; // cancelled mid-quiz: don't place yet
    if (res.record.correct) correct += 1;
  }

  applyPlacement(profile.course, correct, todayISO(now));
  saveProfile(path, profile);

  const startDay = nextLessonDay(profile.course);
  const startLesson = lessonForDay(startDay);
  console.log("");
  console.log(
    renderPlacementResult(correct, PLACEMENT_COUNT, startDay, startLesson?.title ?? ""),
  );
  return true;
}

/** Offer to review a past lesson; no-op if the player declines. */
async function offerReview(
  profile: PlayerProfile,
  path: string,
  rng: () => number,
): Promise<void> {
  if (profile.course.highestCompleted === 0) return;
  const go = await confirm({ message: "Review a past lesson?", initialValue: false });
  if (cancelled(go) || go !== true) return;
  await reviewLessons(profile, path, rng);
}

/** Pick any completed lesson to re-read, with an optional re-try of its checks. */
async function reviewLessons(
  profile: PlayerProfile,
  path: string,
  rng: () => number,
): Promise<void> {
  const done = profile.course.highestCompleted;
  if (done === 0) {
    console.log(pc.dim("\nNo lessons to review yet — learn today's lesson first."));
    return;
  }
  const options = [];
  for (let d = 1; d <= done; d++) {
    const l = lessonForDay(d)!;
    options.push({ value: d, label: `Day ${d}: ${l.title}`, hint: l.block });
  }
  const pick = await select({ message: "Review which lesson?", options });
  if (cancelled(pick)) {
    cancel("Cancelled.");
    return;
  }
  const lesson = lessonForDay(pick as number)!;
  console.log("");
  console.log(renderLesson(lesson, true));

  const redo = await confirm({ message: "Re-try this lesson's checks?", initialValue: false });
  if (cancelled(redo) || redo !== true) return;

  const xpBefore = profile.xp;
  const answers = await runChecks(profile, lesson.checks, rng, profile.course.baseDifficulty);
  finishSession(profile, path, answers, xpBefore);
}

/**
 * The headline feature: take placement if needed, then learn today's one new
 * lesson (read + 2–3 checks) and advance the course — or, if today's lesson is
 * already done or the course is complete, show that and offer review.
 */
async function dailyLesson(
  profile: PlayerProfile,
  path: string,
  rng: () => number,
  now: number,
): Promise<void> {
  const course = profile.course;

  if (!course.placementDone) {
    const placed = await runPlacement(profile, path, now);
    if (!placed) return;
  }

  if (isCourseComplete(course)) {
    console.log(pc.bold(pc.green("\n🎉 Course complete — you've finished all 40 lessons!")));
    await offerReview(profile, path, rng);
    return;
  }

  if (isTodaysLessonDone(course, todayISO(now))) {
    const nextDay = nextLessonDay(course);
    const next = lessonForDay(nextDay);
    console.log(
      `\n${pc.green("✓ You've already learned today's lesson.")} ` +
        (next
          ? `Come back tomorrow for Day ${nextDay}: "${next.title}".`
          : "You've reached the final lesson — come back tomorrow!"),
    );
    await offerReview(profile, path, rng);
    return;
  }

  const day = nextLessonDay(course);
  const lesson = lessonForDay(day)!;
  console.log("");
  console.log(renderLesson(lesson));

  const ready = await confirm({ message: "Ready for today's quick check?", initialValue: true });
  if (cancelled(ready)) {
    cancel("Cancelled.");
    return;
  }
  if (ready !== true) {
    console.log(pc.dim("No problem — come back to finish the check when you're ready."));
    return;
  }

  const xpBefore = profile.xp;
  const answers = await runChecks(profile, lesson.checks, rng, course.baseDifficulty);

  // Only advance the course if every check was answered (not cancelled mid-way).
  if (answers.length === lesson.checks.length) {
    completeLesson(course, now);
    console.log(
      `\n${pc.cyan(pc.bold(`Lesson complete — Day ${day}/${LESSON_COUNT}.`))} ` +
        pc.dim(`Course streak: ${course.streak.current}.`),
    );
  }
  finishSession(profile, path, answers, xpBefore);
}

async function resetProgress(path: string): Promise<PlayerProfile | null> {
  const ok = await confirm({
    message: "Really erase all progress? This cannot be undone.",
    initialValue: false,
  });
  if (cancelled(ok)) {
    cancel("Cancelled.");
    return null;
  }
  if (ok === true) {
    const fresh = emptyProfile(Date.now());
    saveProfile(path, fresh);
    console.log(pc.yellow("Progress reset."));
    return fresh;
  }
  return null;
}

async function interactive(): Promise<void> {
  const path = defaultProfilePath();
  let profile = loadProfile(path, Date.now());
  const rng = makeRng(Date.now() % 2 ** 31);

  console.log(renderSplash(splashStatus(profile)));
  intro(APP_NAME);

  let running = true;
  while (running) {
    const action = await select({
      message: "What would you like to do?",
      options: [
        { value: "lesson", label: lessonMenuLabel(profile, Date.now()) },
        { value: "quick", label: "Quick session (adaptive)" },
        { value: "session", label: "Timed session ⏱ (chained drills, no menus)" },
        { value: "daily", label: "Daily challenge 📅" },
        { value: "practice", label: "Practice one concept" },
        { value: "buckets", label: "Bucket reps 🪣 (value/bluff/showdown/give up, 5s clock)" },
        { value: "whocalls", label: "Who calls? 🎯 (build the calling range)" },
        { value: "stats", label: "View stats" },
        { value: "badges", label: "Achievements 🏆" },
        { value: "help", label: "How it works" },
        { value: "reset", label: "Reset progress" },
        { value: "quit", label: "Quit" },
      ],
    });

    if (cancelled(action) || action === "quit") {
      running = false;
      break;
    }

    switch (action) {
      case "lesson":
        await dailyLesson(profile, path, rng, Date.now());
        break;
      case "quick":
        await quickSession(profile, path, rng);
        break;
      case "session":
        await runTimedSession(profile, path, rng, DEFAULT_SESSION);
        break;
      case "daily":
        await dailyChallenge(profile, path, Date.now());
        break;
      case "practice":
        await practiceConcept(profile, path, rng);
        break;
      case "buckets":
        await bucketReps(profile, path, rng);
        break;
      case "whocalls":
        await whoCallsBuilder(profile, path, rng);
        break;
      case "stats":
        console.log("");
        console.log(renderStats(profile));
        console.log("");
        console.log(renderAttemptStats(loadAttempts(defaultAttemptsPath()), Date.now()));
        break;
      case "badges":
        console.log("");
        console.log(renderBadges(profile));
        break;
      case "help":
        console.log(renderSplash(splashStatus(profile)));
        break;
      case "reset": {
        const fresh = await resetProgress(path);
        if (fresh) profile = fresh;
        break;
      }
      default:
        break;
    }
  }

  outro(`Thanks for training. Level ${level(profile.xp)} · ${profile.xp} XP.`);
}

// --- entry -----------------------------------------------------------------

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  if (argv.includes("--help") || argv.includes("-h")) {
    console.log(renderSplash());
    process.exit(0);
  }
  if (argv.includes("--demo")) {
    runDemo();
    process.exit(0);
  }
  // `--session "pot-odds:3,hand-buckets:5"` runs one timed session and exits;
  // with no spec it runs the default session. Straight to reps, no menus.
  const sessionIdx = argv.indexOf("--session");
  if (sessionIdx !== -1) {
    const spec = argv[sessionIdx + 1];
    const segments = spec ? parseSessionSpec(spec) : DEFAULT_SESSION;
    const path = defaultProfilePath();
    const profile = loadProfile(path, Date.now());
    const rng = makeRng(Date.now() % 2 ** 31);
    intro(APP_NAME);
    await runTimedSession(profile, path, rng, segments);
    outro(`Session done. Level ${level(profile.xp)} · ${profile.xp} XP.`);
    process.exit(0);
  }
  await interactive();
}

void main();
