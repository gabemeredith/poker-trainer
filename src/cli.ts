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
  outro,
  select,
} from "@clack/prompts";
import pc from "picocolors";

import { makeRng } from "./cards/card.js";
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
import { isCorrect } from "./coach/drill.js";
import { comboBonusXp, dailySeed } from "./coach/gamify.js";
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
 * Run one question: render it, present choices, time the answer, record it, show
 * feedback. Returns the AnswerRecord, or null if the user cancelled.
 */
async function runQuestion(
  profile: PlayerProfile,
  concept: ConceptId,
  rng: () => number,
  fixedDifficulty?: number,
): Promise<{ record: AnswerRecord; xpGained: number } | null> {
  const difficulty = fixedDifficulty ?? difficultyFor(profile, concept);
  const q = REGISTRY[concept].generate({ rng, difficulty });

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
  const { xpGained } = recordAnswer(profile, concept, correct, ms, Date.now());

  if (correct) {
    console.log(pc.green(pc.bold("✓ Correct!")));
  } else {
    console.log(pc.red(pc.bold("✗ Incorrect.")));
  }
  console.log(q.explain(chosenIndex));

  return { record: { concept, correct, ms }, xpGained };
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
        { value: "quick", label: "Quick session (adaptive)" },
        { value: "daily", label: "Daily challenge 📅" },
        { value: "practice", label: "Practice one concept" },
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
      case "quick":
        await quickSession(profile, path, rng);
        break;
      case "daily":
        await dailyChallenge(profile, path, Date.now());
        break;
      case "practice":
        await practiceConcept(profile, path, rng);
        break;
      case "stats":
        console.log("");
        console.log(renderStats(profile));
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
  await interactive();
}

void main();
