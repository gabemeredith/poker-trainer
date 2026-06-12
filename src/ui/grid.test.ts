import { describe, expect, it } from "vitest";

import { expandRange } from "../drills/notation.js";
import { TOTAL_COMBOS, comboWeight, gridCode, rangePercent, renderRangeGrid } from "./grid.js";

const strip = (s: string): string => s.replace(/\x1b\[[0-9;]*m/g, "");

describe("gridCode", () => {
  it("places pairs on the diagonal, suited above, offsuit below", () => {
    expect(gridCode(0, 0)).toBe("AA"); // top-left corner
    expect(gridCode(12, 12)).toBe("22"); // bottom-right corner
    expect(gridCode(0, 1)).toBe("AKs"); // above the diagonal → suited
    expect(gridCode(1, 0)).toBe("AKo"); // below the diagonal → offsuit
    expect(gridCode(2, 4)).toBe("QTs");
    expect(gridCode(4, 2)).toBe("QTo");
  });
});

describe("comboWeight / rangePercent", () => {
  it("weights pairs 6, suited 4, offsuit 12", () => {
    expect(comboWeight("AA")).toBe(6);
    expect(comboWeight("AKs")).toBe(4);
    expect(comboWeight("AKo")).toBe(12);
  });

  it("the full 169-hand grid sums to 1326 combos (100%)", () => {
    const all = new Set<string>();
    for (let i = 0; i < 13; i++) {
      for (let j = 0; j < 13; j++) all.add(gridCode(i, j));
    }
    expect(all.size).toBe(169);
    let combos = 0;
    for (const c of all) combos += comboWeight(c);
    expect(combos).toBe(TOTAL_COMBOS);
    expect(rangePercent(all)).toBeCloseTo(1, 10);
  });

  it("pocket pairs alone are 13·6 / 1326 ≈ 5.9%", () => {
    const pairs = new Set(["AA", "KK", "QQ", "JJ", "TT", "99", "88", "77", "66", "55", "44", "33", "22"]);
    expect(rangePercent(pairs)).toBeCloseTo((13 * 6) / 1326, 6);
  });
});

describe("renderRangeGrid", () => {
  it("renders 13 grid rows plus a percentage footer", () => {
    const range = expandRange(["77+", "ATs+", "AQo+"]);
    const out = strip(renderRangeGrid(range, { title: "UTG open" }));
    const lines = out.split("\n");
    // title + 13 rows + footer
    expect(lines.length).toBe(15);
    expect(lines[0]).toContain("UTG open");
    expect(out).toContain("AA");
    expect(out).toContain("% of hands");
  });
});
