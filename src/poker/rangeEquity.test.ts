import { describe, expect, it } from "vitest";

import { makeRng, parseCards } from "../cards/card.js";
import { equity, equityVsRange } from "./equity.js";
import { ARCHETYPES, rangeCombos } from "./range.js";

describe("equityVsRange", () => {
  it("vs a single-combo range matches the fixed-hand equity engine", () => {
    const hero = parseCards("Ah Kh");
    const board = parseCards("Qh 7h 2c");
    const villain = parseCards("Ts 9s");

    const fixed = equity({
      hero,
      board,
      villains: [villain],
      iterations: 6000,
      rng: makeRng(7),
    });
    const range = equityVsRange({
      hero,
      board,
      range: [villain],
      iterations: 6000,
      rng: makeRng(7),
    });
    // Same villain, same iterations — should land within Monte Carlo noise.
    expect(Math.abs(range.equity - fixed.equity)).toBeLessThan(0.05);
  });

  it("hero with the nuts has ~100% equity vs any range", () => {
    const hero = parseCards("As Ks"); // royal-bound: As Ks on Qs Js Ts = made straight flush
    const board = parseCards("Qs Js Ts");
    const dead = [...hero, ...board];
    const range = rangeCombos(ARCHETYPES.wide!, board, dead);
    const r = equityVsRange({ hero, board, range, iterations: 3000, rng: makeRng(3) });
    expect(r.equity).toBeGreaterThan(0.99);
  });

  it("hero is a bigger favorite vs a draw-heavy range than vs a value range", () => {
    // Hero flops top set on a wet board.
    const hero = parseCards("Kc Kd");
    const board = parseCards("Kh 8h 7h");
    const dead = [...hero, ...board];
    const vsValue = equityVsRange({
      hero,
      board,
      range: rangeCombos(ARCHETYPES.value!, board, dead),
      iterations: 4000,
      rng: makeRng(11),
    });
    const vsAir = equityVsRange({
      hero,
      board,
      range: rangeCombos(ARCHETYPES.air!, board, dead),
      iterations: 4000,
      rng: makeRng(11),
    });
    // Air can't beat top set without running out; value hands (e.g. flushes,
    // straights made by the river) win more often.
    expect(vsAir.equity).toBeGreaterThan(vsValue.equity);
  });

  it("throws on an empty range", () => {
    expect(() =>
      equityVsRange({ hero: parseCards("Ah Kh"), board: parseCards("2c 3d 4s"), range: [] }),
    ).toThrow(/at least one combo/);
  });
});
