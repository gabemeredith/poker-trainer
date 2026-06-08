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
import { renderReport, renderStats } from "./ui/render.js";
import { renderSplash, type SplashStatus } from "./ui/splash.js";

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
): Promise<AnswerRecord | null> {
  const difficulty = difficultyFor(profile, concept);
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
  recordAnswer(profile, concept, correct, ms, Date.now());

  if (correct) {
    console.log(pc.green(pc.bold("✓ Correct!")));
  } else {
    console.log(pc.red(pc.bold("✗ Incorrect.")));
  }
  console.log(q.explain(chosenIndex));

  return { concept, correct, ms };
}

/** Run a loop of `count` questions choosing concepts via `pickConcept`. */
async function runLoop(
  profile: PlayerProfile,
  count: number,
  rng: () => number,
  pickConcept: () => ConceptId,
): Promise<AnswerRecord[]> {
  const answers: AnswerRecord[] = [];
  for (let i = 0; i < count; i++) {
    console.log(pc.dim(`\n── Question ${i + 1} of ${count} ──`));
    const concept = pickConcept();
    const record = await runQuestion(profile, concept, rng);
    if (record === null) break; // cancelled
    answers.push(record);
  }
  return answers;
}

/** Save profile + print a session report for the collected answers. */
function finishSession(
  profile: PlayerProfile,
  path: string,
  answers: AnswerRecord[],
  xpBefore: number,
): void {
  saveProfile(path, profile);
  if (answers.length === 0) return;
  const report = buildSessionReport({
    answers,
    xpBefore,
    xpAfter: profile.xp,
    profileAfter: profile,
  });
  console.log("");
  console.log(renderReport(report));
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
        { value: "practice", label: "Practice one concept" },
        { value: "stats", label: "View stats" },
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
      case "practice":
        await practiceConcept(profile, path, rng);
        break;
      case "stats":
        console.log("");
        console.log(renderStats(profile));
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
