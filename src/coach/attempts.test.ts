import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  HAND_CLASS_TAGS,
  TEXTURE_TAGS,
  accuracyByConcept,
  appendAttempt,
  defaultAttemptsPath,
  focusOfWeek,
  loadAttempts,
  tagHeatmap,
  type AttemptRow,
} from "./attempts.js";

const tmpFiles: string[] = [];
function tmpPath(name: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pt-attempts-"));
  const p = path.join(dir, name);
  tmpFiles.push(dir);
  return p;
}

afterEach(() => {
  for (const dir of tmpFiles.splice(0)) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }
});

const DAY0 = Date.parse("2024-01-10T00:00:00.000Z");
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function row(overrides: Partial<AttemptRow> = {}): AttemptRow {
  return {
    at: DAY0,
    concept: "pot-odds",
    correct: true,
    ms: 1000,
    ...overrides,
  };
}

describe("defaultAttemptsPath", () => {
  it("points at ~/.poker-trainer/attempts.jsonl", () => {
    const p = defaultAttemptsPath();
    expect(p.endsWith(path.join(".poker-trainer", "attempts.jsonl"))).toBe(true);
    expect(p.startsWith(os.homedir())).toBe(true);
  });
});

describe("appendAttempt + loadAttempts", () => {
  it("round-trips a single attempt through a fresh nested directory", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pt-attempts-"));
    tmpFiles.push(dir);
    const fp = path.join(dir, "nested", "attempts.jsonl");
    const r = row({ spotId: "AsKd|2h7c9sTdQh", tags: ["ace_high", "air"] });
    appendAttempt(fp, r);
    expect(loadAttempts(fp)).toEqual([r]);
  });

  it("appends multiple rows in order", () => {
    const fp = tmpPath("attempts.jsonl");
    const r1 = row({ at: DAY0, concept: "pot-odds" });
    const r2 = row({ at: DAY0 + 1000, concept: "decision", correct: false });
    appendAttempt(fp, r1);
    appendAttempt(fp, r2);
    expect(loadAttempts(fp)).toEqual([r1, r2]);
  });

  it("drops malformed optional fields but keeps well-formed ones", () => {
    const fp = tmpPath("attempts.jsonl");
    fs.mkdirSync(path.dirname(fp), { recursive: true });
    const lines = [
      JSON.stringify({ at: DAY0, concept: "pot-odds", correct: true, ms: 500, spotId: 42 }),
      JSON.stringify({
        at: DAY0,
        concept: "decision",
        correct: true,
        ms: 500,
        tags: ["ace_high", 5, "paired"],
      }),
    ];
    fs.writeFileSync(fp, `${lines.join("\n")}\n`, "utf8");
    const loaded = loadAttempts(fp);
    expect(loaded).toHaveLength(2);
    expect(loaded[0]!.spotId).toBeUndefined();
    expect(loaded[1]!.tags).toBeUndefined(); // array had a non-string element, dropped whole
  });
});

describe("loadAttempts resilience", () => {
  it("returns [] for a missing file", () => {
    expect(loadAttempts(tmpPath("missing.jsonl"))).toEqual([]);
  });

  it("skips corrupt JSON lines but keeps the good ones", () => {
    const fp = tmpPath("attempts.jsonl");
    fs.mkdirSync(path.dirname(fp), { recursive: true });
    const good = row({ concept: "blockers" });
    const lines = [
      JSON.stringify(good),
      "{ not valid json ",
      "",
      JSON.stringify({ concept: "missing-fields-only" }), // lacks at/correct/ms
    ];
    fs.writeFileSync(fp, `${lines.join("\n")}\n`, "utf8");
    expect(loadAttempts(fp)).toEqual([good]);
  });

  it("skips lines missing required numeric/string/boolean fields", () => {
    const fp = tmpPath("attempts.jsonl");
    fs.mkdirSync(path.dirname(fp), { recursive: true });
    const lines = [
      JSON.stringify({ at: "not-a-number", concept: "pot-odds", correct: true, ms: 100 }),
      JSON.stringify({ at: DAY0, concept: 7, correct: true, ms: 100 }),
      JSON.stringify({ at: DAY0, concept: "pot-odds", correct: "yes", ms: 100 }),
      JSON.stringify({ at: DAY0, concept: "pot-odds", correct: true, ms: "slow" }),
    ];
    fs.writeFileSync(fp, `${lines.join("\n")}\n`, "utf8");
    expect(loadAttempts(fp)).toEqual([]);
  });
});

describe("accuracyByConcept", () => {
  it("aggregates attempts and correct counts per concept", () => {
    const rows: AttemptRow[] = [
      row({ concept: "pot-odds", correct: true }),
      row({ concept: "pot-odds", correct: false }),
      row({ concept: "pot-odds", correct: true }),
      row({ concept: "decision", correct: true }),
    ];
    expect(accuracyByConcept(rows)).toEqual({
      "pot-odds": { attempts: 3, correct: 2 },
      decision: { attempts: 1, correct: 1 },
    });
  });

  it("filters by sinceMs when given", () => {
    const rows: AttemptRow[] = [
      row({ concept: "pot-odds", at: DAY0, correct: false }),
      row({ concept: "pot-odds", at: DAY0 + 10_000, correct: true }),
    ];
    expect(accuracyByConcept(rows, DAY0 + 5_000)).toEqual({
      "pot-odds": { attempts: 1, correct: 1 },
    });
    expect(accuracyByConcept(rows)).toEqual({
      "pot-odds": { attempts: 2, correct: 1 },
    });
  });

  it("returns an empty object for no rows", () => {
    expect(accuracyByConcept([])).toEqual({});
  });
});

describe("tagHeatmap", () => {
  it("places a row's contribution at the intersection of its row and column tags", () => {
    const rows: AttemptRow[] = [
      row({ tags: ["overpair", "paired"], correct: true }),
      row({ tags: ["overpair", "paired"], correct: false }),
      row({ tags: ["air", "monotone"], correct: true }),
      row({ tags: ["overpair", "monotone"], correct: true }), // different cell
    ];
    const grid = tagHeatmap(rows, ["overpair", "air"], ["paired", "monotone"]);
    expect(grid).toHaveLength(2);
    expect(grid[0]).toHaveLength(2);
    expect(grid[0]![0]).toEqual({ attempts: 2, correct: 1 }); // overpair x paired
    expect(grid[0]![1]).toEqual({ attempts: 1, correct: 1 }); // overpair x monotone
    expect(grid[1]![0]).toEqual({ attempts: 0, correct: 0 }); // air x paired
    expect(grid[1]![1]).toEqual({ attempts: 1, correct: 1 }); // air x monotone
  });

  it("ignores rows with no tags or tags matching neither axis", () => {
    const rows: AttemptRow[] = [row({ tags: undefined }), row({ tags: ["busted_draw"] })];
    const grid = tagHeatmap(rows, ["overpair"], ["paired"]);
    expect(grid[0]![0]).toEqual({ attempts: 0, correct: 0 });
  });

  it("sizes the grid to rowTags.length x colTags.length even when empty", () => {
    const grid = tagHeatmap([], HAND_CLASS_TAGS, TEXTURE_TAGS);
    expect(grid).toHaveLength(HAND_CLASS_TAGS.length);
    for (const r of grid) expect(r).toHaveLength(TEXTURE_TAGS.length);
  });
});

describe("focusOfWeek", () => {
  const NOW = DAY0 + WEEK_MS; // anchor "now" a week after DAY0

  it("returns null when nothing meets minAttempts", () => {
    const rows: AttemptRow[] = Array.from({ length: 5 }, () =>
      row({ concept: "pot-odds", at: NOW - 1000, correct: false }),
    );
    expect(focusOfWeek(rows, NOW)).toBeNull();
  });

  it("returns the concept with the lowest accuracy among qualifying concepts", () => {
    const rows: AttemptRow[] = [
      ...Array.from({ length: 10 }, (_, i) => row({ concept: "pot-odds", at: NOW - 1000, correct: i < 8 })), // 80%
      ...Array.from({ length: 10 }, (_, i) => row({ concept: "decision", at: NOW - 1000, correct: i < 3 })), // 30%
    ];
    expect(focusOfWeek(rows, NOW)).toBe("decision");
  });

  it("includes an attempt exactly 7 days old (window edge)", () => {
    const rows: AttemptRow[] = Array.from({ length: 10 }, () =>
      row({ concept: "pot-odds", at: NOW - WEEK_MS, correct: false }),
    );
    expect(focusOfWeek(rows, NOW)).toBe("pot-odds");
  });

  it("excludes an attempt just outside the 7 day window", () => {
    const rows: AttemptRow[] = Array.from({ length: 10 }, () =>
      row({ concept: "pot-odds", at: NOW - WEEK_MS - 1, correct: false }),
    );
    expect(focusOfWeek(rows, NOW)).toBeNull();
  });

  it("respects a custom minAttempts threshold", () => {
    const rows: AttemptRow[] = Array.from({ length: 4 }, () =>
      row({ concept: "pot-odds", at: NOW - 1000, correct: false }),
    );
    expect(focusOfWeek(rows, NOW, 10)).toBeNull();
    expect(focusOfWeek(rows, NOW, 4)).toBe("pot-odds");
  });

  it("breaks ties by more attempts, then alphabetically", () => {
    // Same 50% accuracy, "decision" has more attempts -> wins.
    const rows: AttemptRow[] = [
      ...Array.from({ length: 10 }, (_, i) => row({ concept: "pot-odds", at: NOW - 1000, correct: i < 5 })),
      ...Array.from({ length: 20 }, (_, i) => row({ concept: "decision", at: NOW - 1000, correct: i < 10 })),
    ];
    expect(focusOfWeek(rows, NOW)).toBe("decision");

    // Same accuracy, same attempts -> alphabetically first wins.
    const rowsTied: AttemptRow[] = [
      ...Array.from({ length: 10 }, (_, i) => row({ concept: "pot-odds", at: NOW - 1000, correct: i < 5 })),
      ...Array.from({ length: 10 }, (_, i) => row({ concept: "blockers", at: NOW - 1000, correct: i < 5 })),
    ];
    expect(focusOfWeek(rowsTied, NOW)).toBe("blockers");
  });
});
