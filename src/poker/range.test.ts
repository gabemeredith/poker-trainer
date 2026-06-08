import { describe, expect, it } from "vitest";

import { parseCards } from "../cards/card.js";
import { ARCHETYPES, classifyCombo, rangeCombos } from "./range.js";

describe("classifyCombo", () => {
  it("flags top pair as value", () => {
    const c = classifyCombo(parseCards("Ks Qd"), parseCards("Kh 8h 3c"));
    expect(c.value).toBe(true);
    expect(c.air).toBe(false);
  });

  it("flags an overpair as value", () => {
    const c = classifyCombo(parseCards("As Ad"), parseCards("Kh 8h 3c"));
    expect(c.value).toBe(true);
  });

  it("flags a set as value (pocket pair hitting the board)", () => {
    const c = classifyCombo(parseCards("8s 8c"), parseCards("Kh 8d 3c"));
    expect(c.value).toBe(true);
  });

  it("detects a flush draw the combo contributes to", () => {
    const c = classifyCombo(parseCards("Qh Jh"), parseCards("Kh 8h 3c"));
    expect(c.flushDraw).toBe(true);
    expect(c.value).toBe(false);
  });

  it("detects an open-ended straight draw (2 completers)", () => {
    const c = classifyCombo(parseCards("7s 6c"), parseCards("9h 8d 2c"));
    expect(c.straightDraw).toBe(true);
    expect(c.straightOuts).toBe(2);
  });

  it("flags overcards with no pair or draw as air", () => {
    const c = classifyCombo(parseCards("As Qd"), parseCards("Kh 8c 3d"));
    expect(c.air).toBe(true);
    expect(c.value).toBe(false);
    expect(c.flushDraw).toBe(false);
    expect(c.straightDraw).toBe(false);
  });

  it("flags a second pair as a weak pair, not value", () => {
    const c = classifyCombo(parseCards("8s 7d"), parseCards("Kh 8c 3d"));
    expect(c.weakPair).toBe(true);
    expect(c.value).toBe(false);
  });
});

describe("rangeCombos", () => {
  const board = parseCards("Kh 8h 3c");
  const dead = parseCards("As 2s Kh 8h 3c"); // hero As2s + board

  it("value range contains only value combos and is non-empty", () => {
    const combos = rangeCombos(ARCHETYPES.value!, board, dead);
    expect(combos.length).toBeGreaterThan(0);
    for (const combo of combos) {
      expect(classifyCombo(combo, board).value).toBe(true);
    }
  });

  it("never deals a combo that collides with hero or board", () => {
    const combos = rangeCombos(ARCHETYPES.wide!, board, dead);
    const deadCodes = new Set(["As", "2s", "Kh", "8h", "3c"]);
    for (const combo of combos) {
      for (const card of combo) {
        const code = `${"23456789TJQKA"[card.rank - 2]}${card.suit}`;
        expect(deadCodes.has(code)).toBe(false);
      }
    }
  });

  it("value is a subset of valueAndDraws is a subset of wide", () => {
    const value = rangeCombos(ARCHETYPES.value!, board, dead).length;
    const vad = rangeCombos(ARCHETYPES.valueAndDraws!, board, dead).length;
    const wide = rangeCombos(ARCHETYPES.wide!, board, dead).length;
    expect(value).toBeLessThanOrEqual(vad);
    expect(vad).toBeLessThanOrEqual(wide);
  });
});
