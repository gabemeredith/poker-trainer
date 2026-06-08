import { describe, it, expect } from "vitest";

import { renderSplash } from "./splash.js";

describe("renderSplash", () => {
  it("includes the banner art and all sections", () => {
    const out = renderSplash();
    expect(out).toContain("█"); // block-letter title
    expect(out).toContain("♠");
    expect(out).toContain("T R A I N E R");
    for (const section of [
      "WHAT IT IS",
      "THE DRILLS",
      "ADAPTIVE COACH",
      "PROGRESS",
      "THE MENU",
      "PRO TIP",
    ]) {
      expect(out).toContain(section);
    }
  });

  it("names all four drills", () => {
    const out = renderSplash();
    for (const drill of ["Pot Odds", "Equity & Outs", "Call / Fold", "Preflop RFI"]) {
      expect(out).toContain(drill);
    }
  });

  it("greets a new player differently from a returning one", () => {
    const fresh = renderSplash({ level: 1, xp: 0, streak: 0, isNewPlayer: true });
    const returning = renderSplash({ level: 4, xp: 520, streak: 3, isNewPlayer: false });
    expect(fresh).toContain("Welcome!");
    expect(returning).toContain("Welcome back");
    expect(returning).toContain("520 XP");
  });
});
