import { describe, expect, it } from "vitest";

import type { AttemptRow } from "../coach/attempts.js";
import { renderAttemptStats } from "./heatmap.js";

const NOW = Date.parse("2024-01-17T00:00:00.000Z");
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function row(overrides: Partial<AttemptRow> = {}): AttemptRow {
  return {
    at: NOW - 1000,
    concept: "pot-odds",
    correct: true,
    ms: 1000,
    ...overrides,
  };
}

// Strip ANSI escape codes so assertions work whether picocolors is on or off.
function plain(s: string): string {
  // eslint-disable-next-line no-control-regex
  return s.replace(/\[[0-9;]*m/g, "");
}

describe("renderAttemptStats", () => {
  it("reports total and 7-day rep counts", () => {
    const rows: AttemptRow[] = [
      row({ at: NOW - 1000 }),
      row({ at: NOW - WEEK_MS - 5000 }), // outside the trailing 7 days
    ];
    const out = plain(renderAttemptStats(rows, NOW));
    expect(out).toContain("Total reps: 2");
    expect(out).toContain("Last 7 days: 1");
  });

  it("shows per-concept accuracy sorted worst first", () => {
    const rows: AttemptRow[] = [
      ...Array.from({ length: 10 }, (_, i) => row({ concept: "pot-odds", correct: i < 8 })), // 80%
      ...Array.from({ length: 10 }, (_, i) => row({ concept: "decision", correct: i < 3 })), // 30%
    ];
    const out = plain(renderAttemptStats(rows, NOW));
    expect(out).toContain("decision");
    expect(out).toContain("30%");
    expect(out).toContain("pot-odds");
    expect(out).toContain("80%");
    // worst-first ordering
    expect(out.indexOf("decision")).toBeLessThan(out.indexOf("pot-odds"));
  });

  it("shows a focus of the week line when a concept qualifies", () => {
    const rows: AttemptRow[] = Array.from({ length: 10 }, (_, i) =>
      row({ concept: "blockers", correct: i < 2 }),
    );
    const out = plain(renderAttemptStats(rows, NOW));
    expect(out).toContain("Focus of the week:");
    expect(out).toContain("blockers");
  });

  it("omits the focus of the week line when nothing qualifies", () => {
    const rows: AttemptRow[] = [row({ concept: "pot-odds" })];
    const out = plain(renderAttemptStats(rows, NOW));
    expect(out).not.toContain("Focus of the week:");
  });

  it("omits the heatmap when no row carries both a hand-class and a texture tag", () => {
    const rows: AttemptRow[] = [
      row({ tags: ["overpair"] }), // hand class only
      row({ tags: ["paired"] }), // texture only
    ];
    const out = plain(renderAttemptStats(rows, NOW));
    expect(out).not.toContain("Accuracy by hand class x board texture");
  });

  it("renders the heatmap with abbreviated texture columns when both tag kinds appear together", () => {
    const rows: AttemptRow[] = [
      row({ tags: ["overpair", "paired"], correct: true }),
      row({ tags: ["overpair", "paired"], correct: true }),
      row({ tags: ["air", "monotone"], correct: false }),
    ];
    const out = plain(renderAttemptStats(rows, NOW));
    expect(out).toContain("Accuracy by hand class x board texture");
    expect(out).toContain("overpair");
    expect(out).toContain("air");
    // texture columns abbreviated to 4 chars
    expect(out).toContain("pair"); // "paired" -> "pair"
    expect(out).toContain("mono"); // "monotone" -> "mono"
    expect(out).toContain("100%"); // overpair x paired: 2/2
    expect(out).toContain("0%"); // air x monotone: 0/1
    // hand-class rows with zero attempts everywhere are omitted
    expect(out).not.toContain("two_pair_plus");
    expect(out).not.toContain("busted_draw");
  });

  it("marks empty heatmap cells with a dim placeholder rather than a percentage", () => {
    const rows: AttemptRow[] = [
      row({ tags: ["overpair", "paired"], correct: true }),
      row({ tags: ["overpair", "monotone"], correct: false }),
    ];
    const out = renderAttemptStats(rows, NOW);
    expect(plain(out)).toContain("--");
  });
});
