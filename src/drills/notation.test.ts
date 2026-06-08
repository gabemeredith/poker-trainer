import { describe, it, expect } from "vitest";

import { parseCard } from "../cards/card.js";
import { expandRange, handNotation } from "./notation.js";

describe("handNotation", () => {
  it("pairs", () => {
    expect(handNotation(parseCard("7c"), parseCard("7d"))).toBe("77");
    expect(handNotation(parseCard("Ac"), parseCard("As"))).toBe("AA");
  });

  it("suited, higher rank first", () => {
    expect(handNotation(parseCard("As"), parseCard("Ks"))).toBe("AKs");
    expect(handNotation(parseCard("Ks"), parseCard("As"))).toBe("AKs");
  });

  it("offsuit, higher rank first", () => {
    expect(handNotation(parseCard("Ah"), parseCard("Kd"))).toBe("AKo");
    expect(handNotation(parseCard("Kd"), parseCard("Ah"))).toBe("AKo");
  });
});

describe("expandRange", () => {
  it("pairs with + includes 77..AA, excludes 66", () => {
    const set = expandRange(["77+"]);
    for (const r of ["77", "88", "99", "TT", "JJ", "QQ", "KK", "AA"]) {
      expect(set.has(r)).toBe(true);
    }
    expect(set.has("66")).toBe(false);
    expect(set.size).toBe(8);
  });

  it("single pair", () => {
    const set = expandRange(["TT"]);
    expect([...set]).toEqual(["TT"]);
  });

  it("suited + fixes the high card: ATs+ = ATs,AJs,AQs,AKs", () => {
    const set = expandRange(["ATs+"]);
    expect([...set].sort()).toEqual(["AJs", "AKs", "AQs", "ATs"].sort());
  });

  it("A2s+ gives all 12 suited aces A2s..AKs", () => {
    const set = expandRange(["A2s+"]);
    const expected: string[] = [];
    for (const lo of ["2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K"]) {
      expected.push(`A${lo}s`);
    }
    expect(set.size).toBe(12);
    for (const code of expected) expect(set.has(code)).toBe(true);
  });

  it("single suited and offsuit", () => {
    expect([...expandRange(["JTs"])]).toEqual(["JTs"]);
    expect([...expandRange(["KQo"])]).toEqual(["KQo"]);
    expect([...expandRange(["54s"])]).toEqual(["54s"]);
  });

  it("offsuit + : AQo+ = AQo,AKo", () => {
    const set = expandRange(["AQo+"]);
    expect([...set].sort()).toEqual(["AKo", "AQo"].sort());
  });

  it("dedupes across tokens", () => {
    const set = expandRange(["77+", "TT", "ATs+", "AJs"]);
    // TT already in 77+, AJs already in ATs+.
    expect(set.has("TT")).toBe(true);
    expect(set.has("AJs")).toBe(true);
  });
});
