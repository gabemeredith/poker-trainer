/**
 * Pure string builders for the terminal UI. No prompting and no I/O — every
 * function returns a string so they can be unit-tested and reused freely. Color
 * comes from picocolors; we never gate on TTY here.
 */

import pc from "picocolors";

import { type Card, cardLabel } from "../cards/card.js";
import { CONCEPTS, CONCEPT_IDS, type ConceptId } from "../coach/concepts.js";
import {
  accuracy,
  avgMs,
  level,
  type PlayerProfile,
} from "../coach/profile.js";
import type { SessionReport } from "../coach/report.js";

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
  lines.push(
    `${pc.bold("Level")} ${level(profile.xp)}  ${pc.dim("·")}  ${pc.bold("XP")} ${profile.xp}  ${pc.dim("·")}  ${pc.bold("Streak")} ${profile.streak.current} (best ${profile.streak.best})`,
  );
  return lines.join("\n");
}

const CONCEPT_NAME: Record<ConceptId, string> = {
  "pot-odds": CONCEPTS["pot-odds"].name,
  "equity-outs": CONCEPTS["equity-outs"].name,
  decision: CONCEPTS.decision.name,
  preflop: CONCEPTS.preflop.name,
};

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
    lines.push(
      pc.green(
        pc.bold(`⭐ Level up! ${report.levelBefore} → ${report.levelAfter}`),
      ),
    );
  } else {
    lines.push(pc.dim(`Level ${report.levelAfter}`));
  }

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
