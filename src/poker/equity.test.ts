import { describe, it, expect } from "vitest";
import { parseCards, makeRng } from "../cards/card.js";
import { equity } from "./equity.js";

const ITER = 20000;
const SEED = 12345;

describe("equity - preflop matchups", () => {
  it("AA vs KK heads-up ~0.82 for AA", () => {
    const r = equity({
      hero: parseCards("Ah As"),
      villains: [parseCards("Kh Ks")],
      iterations: ITER,
      rng: makeRng(SEED),
    });
    expect(r.equity).toBeGreaterThan(0.80);
    expect(r.equity).toBeLessThan(0.84);
  });

  it("AKs vs QQ heads-up ~0.46 for AK (the race)", () => {
    const r = equity({
      hero: parseCards("Ah Kh"),
      villains: [parseCards("Qs Qd")],
      iterations: ITER,
      rng: makeRng(SEED),
    });
    expect(r.equity).toBeGreaterThan(0.43);
    expect(r.equity).toBeLessThan(0.49);
  });

  it("AA vs 22 heads-up dominated (~0.83 for AA)", () => {
    // AA vs a small underpair runs ~82-83% for AA in reality. Observed ~0.832.
    const r = equity({
      hero: parseCards("Ah As"),
      villains: [parseCards("2h 2s")],
      iterations: ITER,
      rng: makeRng(SEED),
    });
    expect(r.equity).toBeGreaterThan(0.80);
    expect(r.equity).toBeLessThan(0.85);
  });
});

describe("equity - board states", () => {
  it("made royal flush on board is ~1.0", () => {
    const r = equity({
      hero: parseCards("As Ks"),
      board: parseCards("Qs Js Ts 2c 3d"),
      opponents: 1,
      iterations: ITER,
      rng: makeRng(SEED),
    });
    expect(r.equity).toBeGreaterThan(0.99);
  });

  it("symmetric random spot returns equity strictly in (0,1)", () => {
    const r = equity({
      hero: parseCards("Ac Ad"),
      opponents: 1,
      iterations: ITER,
      rng: makeRng(SEED),
    });
    expect(r.equity).toBeGreaterThan(0);
    expect(r.equity).toBeLessThan(1);
  });
});

describe("equity - validation", () => {
  it("throws on overlapping cards between hero and villain", () => {
    expect(() =>
      equity({
        hero: parseCards("Ah As"),
        villains: [parseCards("Ah Ks")],
        iterations: 10,
        rng: makeRng(SEED),
      }),
    ).toThrow();
  });
});
