/**
 * Append-only JSONL log of every drill rep, the analytics substrate.
 *
 * Every answer, right or wrong, gets one line. We never rewrite or compact the
 * file, so appends are cheap and crash-safe: a partially written line at the
 * tail (or any hand-edited garbage) just gets skipped on load rather than
 * corrupting the whole log. This mirrors profile.ts: paths and clocks are
 * always parameters, and loading never throws.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export interface AttemptRow {
  at: number; // epoch ms
  concept: string; // drill/concept id
  correct: boolean;
  ms: number; // time to answer
  spotId?: string;
  tags?: string[]; // e.g. ["ace_high", "paired", "top_pair_weak_kicker"]
}

/** Hero hand class tags a river spot can carry (mirrors river.ts, not imported to avoid a build-order dependency). */
export const HAND_CLASS_TAGS: readonly string[] = [
  "two_pair_plus",
  "overpair",
  "top_pair_good_kicker",
  "top_pair_weak_kicker",
  "second_pair",
  "weak_pair",
  "busted_draw",
  "air",
];

/** Board texture tags a river spot can carry (mirrors river.ts, not imported to avoid a build-order dependency). */
export const TEXTURE_TAGS: readonly string[] = [
  "paired",
  "monotone",
  "two_tone",
  "rainbow",
  "ace_high",
  "connected",
];

/** Default on-disk location: ~/.poker-trainer/attempts.jsonl */
export function defaultAttemptsPath(): string {
  return path.join(os.homedir(), ".poker-trainer", "attempts.jsonl");
}

/** Append one attempt as a JSON line. Creates the parent directory if needed. */
export function appendAttempt(filePath: string, row: AttemptRow): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.appendFileSync(filePath, `${JSON.stringify(row)}\n`, "utf8");
}

function isValidRow(candidate: unknown): candidate is AttemptRow {
  if (typeof candidate !== "object" || candidate === null) return false;
  const c = candidate as Record<string, unknown>;
  return (
    typeof c.at === "number" &&
    typeof c.concept === "string" &&
    typeof c.correct === "boolean" &&
    typeof c.ms === "number"
  );
}

/**
 * Read + parse every line of the attempts log. Never throws: a missing file
 * yields [], and any line that fails to parse (or lacks the required fields)
 * is skipped rather than aborting the whole load. Optional `spotId`/`tags`
 * are kept only when well-formed, dropped otherwise.
 */
export function loadAttempts(filePath: string): AttemptRow[] {
  let raw: string;
  try {
    raw = fs.readFileSync(filePath, "utf8");
  } catch {
    return [];
  }

  const rows: AttemptRow[] = [];
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (trimmed === "") continue;

    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      continue;
    }
    if (!isValidRow(parsed)) continue;

    const row: AttemptRow = {
      at: parsed.at,
      concept: parsed.concept,
      correct: parsed.correct,
      ms: parsed.ms,
    };
    const candidate = parsed as unknown as Record<string, unknown>;
    if (typeof candidate.spotId === "string") {
      row.spotId = candidate.spotId;
    }
    if (Array.isArray(candidate.tags) && candidate.tags.every((t) => typeof t === "string")) {
      row.tags = candidate.tags as string[];
    }
    rows.push(row);
  }
  return rows;
}

export interface CellStat {
  attempts: number;
  correct: number;
}

function emptyCell(): CellStat {
  return { attempts: 0, correct: 0 };
}

/**
 * Aggregate attempts/correct per concept. When `sinceMs` is given, only rows
 * with `at >= sinceMs` count.
 */
export function accuracyByConcept(rows: AttemptRow[], sinceMs?: number): Record<string, CellStat> {
  const out: Record<string, CellStat> = {};
  for (const row of rows) {
    if (sinceMs !== undefined && row.at < sinceMs) continue;
    const cell = (out[row.concept] ??= emptyCell());
    cell.attempts += 1;
    if (row.correct) cell.correct += 1;
  }
  return out;
}

/**
 * Cross-tab of attempts by two tag axes, e.g. hand class (rows) x board
 * texture (columns). A row contributes to cell (r, c) iff its tags include
 * both `rowTags[r]` and `colTags[c]`; rows can land in multiple cells (or
 * none) since tags aren't mutually exclusive across axes.
 */
export function tagHeatmap(
  rows: AttemptRow[],
  rowTags: readonly string[],
  colTags: readonly string[],
): CellStat[][] {
  const grid: CellStat[][] = rowTags.map(() => colTags.map(() => emptyCell()));
  for (const row of rows) {
    const tags = row.tags;
    if (!tags || tags.length === 0) continue;
    const tagSet = new Set(tags);
    for (let r = 0; r < rowTags.length; r++) {
      if (!tagSet.has(rowTags[r]!)) continue;
      for (let c = 0; c < colTags.length; c++) {
        if (!tagSet.has(colTags[c]!)) continue;
        const cell = grid[r]![c]!;
        cell.attempts += 1;
        if (row.correct) cell.correct += 1;
      }
    }
  }
  return grid;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * The weakest concept over the trailing 7 days (`at >= now - 7d`), among
 * concepts with at least `minAttempts` attempts in that window. Ties break
 * toward more attempts, then alphabetically. Returns null when nothing
 * qualifies.
 */
export function focusOfWeek(rows: AttemptRow[], now: number, minAttempts = 10): string | null {
  const since = now - WEEK_MS;
  const stats = accuracyByConcept(rows, since);

  let best: { concept: string; accuracy: number; attempts: number } | null = null;
  for (const [concept, cell] of Object.entries(stats)) {
    if (cell.attempts < minAttempts) continue;
    const acc = cell.correct / cell.attempts;
    if (
      best === null ||
      acc < best.accuracy ||
      (acc === best.accuracy && cell.attempts > best.attempts) ||
      (acc === best.accuracy && cell.attempts === best.attempts && concept < best.concept)
    ) {
      best = { concept, accuracy: acc, attempts: cell.attempts };
    }
  }
  return best?.concept ?? null;
}
