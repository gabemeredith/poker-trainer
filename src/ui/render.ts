/**
 * Pure string builders for the terminal UI. No prompting and no I/O — every
 * function returns a string so they can be unit-tested and reused freely. Color
 * comes from picocolors; we never gate on TTY here.
 */

import pc from "picocolors";

import { type Card, cardLabel } from "../cards/card.js";
import { BADGES, type Badge } from "../coach/achievements.js";
import { CONCEPTS, CONCEPT_IDS, type ConceptId } from "../coach/concepts.js";
import { lessonForDay } from "../coach/curriculum.js";
import { comboMultiplier, nextComboThreshold } from "../coach/gamify.js";
import {
  accuracy,
  avgMs,
  level,
  type PlayerProfile,
} from "../coach/profile.js";
import type { SessionReport } from "../coach/report.js";
import { renderCourseProgress } from "./lesson.js";

/** XP at which level L begins: 50·(L−1)². */
function levelFloor(l: number): number {
  return 50 * (l - 1) ** 2;
}

/**
 * A visual XP progress bar toward the next level, e.g.
 * `Lvl 4  ██████░░░░  320/450 XP`.
 */
export function renderXpBar(xp: number, width = 10): string {
  const l = level(xp);
  const base = levelFloor(l);
  const next = levelFloor(l + 1);
  const span = next - base;
  const into = xp - base;
  const filled = Math.max(0, Math.min(width, Math.round((into / span) * width)));
  const bar = pc.green("█".repeat(filled)) + pc.dim("░".repeat(width - filled));
  return `${pc.bold(`Lvl ${l}`)}  ${bar}  ${pc.dim(`${xp - base}/${span} to Lvl ${l + 1}`)}`;
}

/** A combo meter for the current run of consecutive correct answers. */
export function renderComboMeter(runLength: number): string {
  const mult = comboMultiplier(runLength);
  if (runLength < 2) return "";
  const flames = "🔥".repeat(Math.min(4, mult));
  const next = nextComboThreshold(runLength);
  const hint =
    next === null
      ? pc.dim("(max combo!)")
      : pc.dim(`(${next - runLength} more for ×${comboMultiplier(next)})`);
  return `${pc.bold(pc.yellow(`Combo ×${mult}`))} ${flames} ${pc.dim(`${runLength} in a row`)} ${hint}`;
}

/** Banner shown when a session pushes the player up one or more levels. */
export function renderLevelUpBanner(before: number, after: number): string {
  const top = "✨".repeat(12);
  return [
    pc.yellow(top),
    pc.bold(pc.yellow(`   LEVEL UP!  ${before} → ${after}   `)),
    pc.yellow(top),
  ].join("\n");
}

/** Earned + locked achievements, for the badges screen. */
export function renderBadges(profile: PlayerProfile): string {
  const owned = new Set(profile.badges);
  const lines: string[] = [pc.bold("── Achievements ──")];
  const earned = BADGES.filter((b) => owned.has(b.id));
  const locked = BADGES.filter((b) => !owned.has(b.id));
  lines.push(pc.dim(`${earned.length}/${BADGES.length} unlocked`));
  lines.push("");
  const fmt = (b: Badge, on: boolean): string =>
    on
      ? `${b.icon}  ${pc.bold(b.name)} — ${pc.dim(b.description)}`
      : pc.dim(`🔒  ${b.name} — ${b.description}`);
  for (const b of earned) lines.push(fmt(b, true));
  for (const b of locked) lines.push(fmt(b, false));
  return lines.join("\n");
}

/** Render a single card with a colored unicode label (red for hearts/diamonds). */
export function renderCard(card: Card): string {
  const label = cardLabel(card);
  if (card.suit === "h" || card.suit === "d") {
    return pc.red(label);
  }
  return pc.dim(label);
}

/** Render a list of cards space-joined. */
export function renderCards(cards: readonly Card[]): string {
  return cards.map(renderCard).join(" ");
}

/** A labeled "Board: ..." line. */
export function boardLine(board: readonly Card[]): string {
  if (board.length === 0) {
    return `${pc.bold("Board:")} ${pc.dim("(none)")}`;
  }
  return `${pc.bold("Board:")} ${renderCards(board)}`;
}

/** A labeled "Hand: ..." line. */
export function handLine(cards: readonly Card[]): string {
  return `${pc.bold("Hand:")}  ${renderCards(cards)}`;
}

function pct(x: number): string {
  return `${Math.round(x * 100)}%`;
}

function secs(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

/** A multi-line stats table: per-concept attempts/accuracy/avg-time + overall. */
export function renderStats(profile: PlayerProfile): string {
  const lines: string[] = [];
  lines.push(pc.bold("── Your Stats ──"));

  const header = `${"Concept".padEnd(22)}${"Att".padStart(5)}${"Acc".padStart(7)}${"Avg".padStart(8)}`;
  lines.push(pc.dim(header));

  for (const id of CONCEPT_IDS) {
    const stat = profile.concepts[id];
    const name = CONCEPTS[id].name;
    const att = String(stat.attempts);
    const acc = stat.attempts === 0 ? "-" : pct(accuracy(stat));
    const avg = stat.attempts === 0 ? "-" : secs(avgMs(stat));
    lines.push(
      `${name.padEnd(22)}${att.padStart(5)}${acc.padStart(7)}${avg.padStart(8)}`,
    );
  }

  lines.push("");
  lines.push(`${renderXpBar(profile.xp)}  ${pc.dim("·")}  ${pc.bold("XP")} ${profile.xp}`);
  lines.push(
    `${pc.bold("Daily streak")} ${profile.streak.current} (best ${profile.streak.best})  ${pc.dim("·")}  ${pc.bold("Badges")} ${profile.badges.length}/${BADGES.length}`,
  );

  lines.push("");
  const nextLesson = lessonForDay(profile.course.highestCompleted + 1);
  lines.push(renderCourseProgress(profile, nextLesson?.title ?? null));
  return lines.join("\n");
}

/** Display name for each concept, derived so new concepts need no upkeep here. */
const CONCEPT_NAME = Object.fromEntries(
  CONCEPT_IDS.map((id) => [id, CONCEPTS[id].name]),
) as Record<ConceptId, string>;

/** A session report-card string built from a SessionReport. */
export function renderReport(report: SessionReport): string {
  const lines: string[] = [];
  lines.push(pc.bold("══ Session Report ══"));
  lines.push(
    `${pc.bold("Score:")} ${report.correct}/${report.total}  (${pc.cyan(pct(report.accuracy))})`,
  );
  lines.push(`${pc.bold("Avg time:")} ${secs(report.avgMs)}`);
  lines.push(`${pc.bold("XP gained:")} ${pc.green(`+${report.xpGained}`)}`);
  lines.push(
    `${pc.bold("Best in-session streak:")} ${report.bestStreakInSession}`,
  );
  lines.push(`${pc.bold("Current daily streak:")} ${report.streakCurrent}`);

  if (report.leveledUp) {
    lines.push(renderLevelUpBanner(report.levelBefore, report.levelAfter));
  }
  lines.push(renderXpBar(report.xpAfter));

  if (report.perConcept.length > 0) {
    lines.push("");
    lines.push(pc.bold("By concept:"));
    for (const line of report.perConcept) {
      const name = CONCEPT_NAME[line.concept];
      const body = `  ${name.padEnd(22)} ${line.correct}/${line.attempts}  (${pct(line.accuracy)})`;
      if (report.weakest === line.concept && report.perConcept.length > 1) {
        lines.push(`${pc.yellow(body)} ${pc.yellow("← focus here")}`);
      } else {
        lines.push(body);
      }
    }
  }

  return lines.join("\n");
}
