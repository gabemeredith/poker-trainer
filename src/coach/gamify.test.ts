import { describe, expect, it } from "vitest";

import { comboBonusXp, comboMultiplier, dailySeed, nextComboThreshold } from "./gamify.js";

describe("comboMultiplier", () => {
  it("steps up at 3, 5, and 8 in a row", () => {
    expect(comboMultiplier(0)).toBe(1);
    expect(comboMultiplier(1)).toBe(1);
    expect(comboMultiplier(2)).toBe(1);
    expect(comboMultiplier(3)).toBe(2);
    expect(comboMultiplier(4)).toBe(2);
    expect(comboMultiplier(5)).toBe(3);
    expect(comboMultiplier(7)).toBe(3);
    expect(comboMultiplier(8)).toBe(4);
    expect(comboMultiplier(20)).toBe(4);
  });
});

describe("comboBonusXp", () => {
  it("is zero at ×1 and base·(mult−1) otherwise", () => {
    expect(comboBonusXp(10, 1)).toBe(0);
    expect(comboBonusXp(10, 3)).toBe(10); // ×2 → +base
    expect(comboBonusXp(12, 5)).toBe(24); // ×3 → +2·base
    expect(comboBonusXp(10, 8)).toBe(30); // ×4 → +3·base
  });
});

describe("nextComboThreshold", () => {
  it("points to the run length that raises the multiplier", () => {
    expect(nextComboThreshold(0)).toBe(3);
    expect(nextComboThreshold(2)).toBe(3);
    expect(nextComboThreshold(3)).toBe(5);
    expect(nextComboThreshold(5)).toBe(8);
    expect(nextComboThreshold(8)).toBeNull(); // top tier
  });
});

describe("dailySeed", () => {
  it("is stable per calendar day and varies across days", () => {
    expect(dailySeed("2026-06-08")).toBe(20260608);
    expect(dailySeed("2026-06-08")).toBe(dailySeed("2026-06-08"));
    expect(dailySeed("2026-06-08")).not.toBe(dailySeed("2026-06-09"));
  });
});
