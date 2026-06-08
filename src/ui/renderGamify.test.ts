import { describe, expect, it } from "vitest";

import { emptyProfile } from "../coach/profile.js";
import { renderBadges, renderComboMeter, renderLevelUpBanner, renderXpBar } from "./render.js";

const strip = (s: string): string => s.replace(/\x1b\[[0-9;]*m/g, "");

describe("renderXpBar", () => {
  it("shows the current level and progress to the next", () => {
    // L2 spans 50..200; xp=125 is halfway.
    const out = strip(renderXpBar(125, 10));
    expect(out).toContain("Lvl 2");
    expect(out).toContain("to Lvl 3");
    expect(out).toContain("75/150");
    expect((out.match(/█/g) ?? []).length).toBe(5); // half-filled
  });
});

describe("renderComboMeter", () => {
  it("is empty below a 2-run and shows the multiplier above it", () => {
    expect(renderComboMeter(1)).toBe("");
    const out = strip(renderComboMeter(3));
    expect(out).toContain("Combo ×2");
    expect(out).toContain("3 in a row");
  });
});

describe("renderLevelUpBanner", () => {
  it("announces the level change", () => {
    expect(strip(renderLevelUpBanner(3, 4))).toContain("LEVEL UP!  3 → 4");
  });
});

describe("renderBadges", () => {
  it("counts unlocked vs total and lists locked ones", () => {
    const p = emptyProfile(0);
    p.badges.push("first-blood");
    const out = strip(renderBadges(p));
    expect(out).toContain("Achievements");
    expect(out).toMatch(/1\/\d+ unlocked/);
    expect(out).toContain("First Blood");
    expect(out).toContain("🔒"); // at least one locked badge
  });
});
