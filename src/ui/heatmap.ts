/**
 * Renders the attempts log (see coach/attempts.ts) as a compact terminal
 * report: overall volume, per-concept accuracy, the week's weakest concept,
 * and a hand-class x board-texture heatmap so a player can see *where*
 * their leaks are, not just an aggregate score.
 */

import pc from "picocolors";

import {
  type AttemptRow,
  type CellStat,
  HAND_CLASS_TAGS,
  TEXTURE_TAGS,
  accuracyByConcept,
  focusOfWeek,
  tagHeatmap,
} from "../coach/attempts.js";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Color a percentage the same way everywhere: green >= 80, yellow >= 60, red below. */
function colorPct(pct: number, text: string): string {
  if (pct >= 80) return pc.green(text);
  if (pct >= 60) return pc.yellow(text);
  return pc.red(text);
}

/**
 * A cross-tab table: rows are hand classes, columns are board textures
 * (abbreviated to 4 characters), cells are accuracy percentages. Rows with
 * zero attempts in every cell are dropped so an unused axis doesn't clutter
 * the table.
 */
function renderHeatmapTable(
  grid: CellStat[][],
  rowLabels: readonly string[],
  colLabels: readonly string[],
): string[] {
  const rowIdxs = rowLabels
    .map((_, i) => i)
    .filter((i) => grid[i]!.some((cell) => cell.attempts > 0));
  if (rowIdxs.length === 0) return [];

  const colWidth = 4;
  const labelWidth = Math.max(...rowIdxs.map((i) => rowLabels[i]!.length));

  const lines: string[] = [];
  const header =
    `${" ".repeat(labelWidth)}  ` +
    colLabels.map((c) => pc.dim(c.slice(0, colWidth).padStart(colWidth))).join(" ");
  lines.push(header);

  for (const i of rowIdxs) {
    const cells = grid[i]!.map((cell) => {
      if (cell.attempts === 0) {
        return pc.dim("--".padStart(colWidth));
      }
      const pct = Math.round((cell.correct / cell.attempts) * 100);
      return colorPct(pct, `${pct}%`.padStart(colWidth));
    });
    lines.push(`${rowLabels[i]!.padEnd(labelWidth)}  ${cells.join(" ")}`);
  }
  return lines;
}

/**
 * A short multi-line report: total and trailing-7-day rep counts, accuracy
 * per concept (worst first), the week's focus concept when one qualifies,
 * and the hand-class x texture heatmap when any attempt carries both kinds
 * of tag.
 */
export function renderAttemptStats(rows: AttemptRow[], now: number): string {
  const lines: string[] = [];
  const weekRows = rows.filter((r) => r.at >= now - WEEK_MS);

  lines.push(pc.bold("── Attempt Stats ──"));
  lines.push(
    `Total reps: ${rows.length}  ${pc.dim("·")}  Last 7 days: ${weekRows.length}`,
  );

  const byConcept = accuracyByConcept(rows);
  const entries = Object.entries(byConcept).map(([concept, cell]) => ({
    concept,
    attempts: cell.attempts,
    accuracy: cell.attempts === 0 ? 0 : cell.correct / cell.attempts,
  }));
  entries.sort(
    (a, b) =>
      a.accuracy - b.accuracy ||
      b.attempts - a.attempts ||
      a.concept.localeCompare(b.concept),
  );

  if (entries.length > 0) {
    lines.push("");
    for (const e of entries) {
      const pct = Math.round(e.accuracy * 100);
      lines.push(
        `${e.concept.padEnd(14)} ${String(e.attempts).padStart(3)} reps  ${colorPct(pct, `${pct}%`)}`,
      );
    }
  }

  const focus = focusOfWeek(rows, now);
  if (focus !== null) {
    lines.push("");
    lines.push(`${pc.bold("Focus of the week:")} ${pc.yellow(focus)}`);
  }

  const hasHeatmapData = rows.some((row) => {
    const tags = row.tags;
    if (!tags || tags.length === 0) return false;
    const hasHandClass = tags.some((t) => HAND_CLASS_TAGS.includes(t));
    const hasTexture = tags.some((t) => TEXTURE_TAGS.includes(t));
    return hasHandClass && hasTexture;
  });

  if (hasHeatmapData) {
    const grid = tagHeatmap(rows, HAND_CLASS_TAGS, TEXTURE_TAGS);
    const tableLines = renderHeatmapTable(grid, HAND_CLASS_TAGS, TEXTURE_TAGS);
    if (tableLines.length > 0) {
      lines.push("");
      lines.push(pc.bold("Accuracy by hand class x board texture"));
      lines.push(...tableLines);
    }
  }

  return lines.join("\n");
}
