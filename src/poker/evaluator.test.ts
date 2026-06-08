import { describe, it, expect } from "vitest";
import { parseCards } from "../cards/card.js";
import {
  HandCategory,
  evaluate,
  compareHands,
} from "./evaluator.js";

function cat(codes: string): HandCategory {
  return evaluate(parseCards(codes)).category;
}

describe("evaluate - category detection", () => {
  it("detects HIGH_CARD", () => {
    expect(cat("Ah Kd 9s 7c 4h")).toBe(HandCategory.HIGH_CARD);
  });
  it("detects PAIR", () => {
    expect(cat("Ah Ad 9s 7c 4h")).toBe(HandCategory.PAIR);
  });
  it("detects TWO_PAIR", () => {
    expect(cat("Ah Ad 9s 9c 4h")).toBe(HandCategory.TWO_PAIR);
  });
  it("detects TRIPS", () => {
    expect(cat("Ah Ad As 9c 4h")).toBe(HandCategory.TRIPS);
  });
  it("detects STRAIGHT", () => {
    expect(cat("9h 8d 7s 6c 5h")).toBe(HandCategory.STRAIGHT);
  });
  it("detects wheel STRAIGHT with five high", () => {
    const v = evaluate(parseCards("Ah 2c 3d 4s 5h"));
    expect(v.category).toBe(HandCategory.STRAIGHT);
    expect(v.ranks).toEqual([5]); // five high, not ace
    expect(v.label).toBe("Straight, Ace to Five");
  });
  it("detects FLUSH", () => {
    expect(cat("Ah Kh 9h 7h 4h")).toBe(HandCategory.FLUSH);
  });
  it("detects FULL_HOUSE", () => {
    expect(cat("Kh Kd Ks 3c 3h")).toBe(HandCategory.FULL_HOUSE);
  });
  it("detects QUADS", () => {
    expect(cat("Kh Kd Ks Kc 3h")).toBe(HandCategory.QUADS);
  });
  it("detects STRAIGHT_FLUSH", () => {
    expect(cat("9s 8s 7s 6s 5s")).toBe(HandCategory.STRAIGHT_FLUSH);
  });
  it("treats royal flush as the top STRAIGHT_FLUSH", () => {
    const v = evaluate(parseCards("Ts Js Qs Ks As"));
    expect(v.category).toBe(HandCategory.STRAIGHT_FLUSH);
    expect(v.ranks).toEqual([14]);
  });
});

describe("evaluate - hand ordering", () => {
  it("orders categories strictly by score", () => {
    const hands = [
      "Ah Kd 9s 7c 4h", // high card
      "2h 2d 9s 7c 4h", // pair
      "3h 3d 9s 9c 4h", // two pair
      "4h 4d 4s 9c 2h", // trips
      "9h 8d 7s 6c 5h", // straight
      "Ah Kh 9h 7h 4h", // flush
      "Kh Kd Ks 3c 3h", // full house
      "Kh Kd Ks Kc 3h", // quads
      "9s 8s 7s 6s 5s", // straight flush
    ].map((c) => evaluate(parseCards(c)));

    for (let i = 1; i < hands.length; i++) {
      expect(hands[i]!.score).toBeGreaterThan(hands[i - 1]!.score);
      expect(compareHands(hands[i]!, hands[i - 1]!)).toBeGreaterThan(0);
    }
  });
});

describe("evaluate - kicker comparisons", () => {
  it("pair of Aces with K kicker beats pair of Aces with Q kicker", () => {
    const a = evaluate(parseCards("Ah Ad Kh 7c 4h"));
    const b = evaluate(parseCards("As Ac Qh 7d 4s"));
    expect(compareHands(a, b)).toBeGreaterThan(0);
  });
  it("higher two pair beats lower two pair", () => {
    const a = evaluate(parseCards("Kh Kd 3s 3c 9h")); // KK33
    const b = evaluate(parseCards("Qh Qd Js Jc 9d")); // QQJJ
    expect(compareHands(a, b)).toBeGreaterThan(0);
  });
  it("two pair with same pairs decided by kicker", () => {
    const a = evaluate(parseCards("Kh Kd 3s 3c Ah")); // KK33 A
    const b = evaluate(parseCards("Ks Kc 3h 3d Qh")); // KK33 Q
    expect(compareHands(a, b)).toBeGreaterThan(0);
  });
  it("flush compared by high cards", () => {
    const a = evaluate(parseCards("Ah Kh 9h 7h 4h")); // A-high flush
    const b = evaluate(parseCards("Kd Qd 9d 7d 4d")); // K-high flush
    expect(compareHands(a, b)).toBeGreaterThan(0);
  });
});

describe("evaluate - best 5 of 7", () => {
  it("finds a flush using 5 of 6 suited cards, not the naive first 5", () => {
    // First five cards alphabetically would be "Ah Kh 2c 3d 4s" -> high card.
    // True best is the heart flush A K 9 7 5.
    const v = evaluate(parseCards("Ah Kh 2c 9h 7h 5h 3d"));
    expect(v.category).toBe(HandCategory.FLUSH);
    expect(v.ranks).toEqual([14, 13, 9, 7, 5]);
  });

  it("finds the best straight in 7 cards", () => {
    const v = evaluate(parseCards("9h 8d 7s 6c 5h 2d 2s"));
    expect(v.category).toBe(HandCategory.STRAIGHT);
    expect(v.ranks).toEqual([9]);
  });
});

describe("evaluate - wheel straight flush", () => {
  it("As 2s 3s 4s 5s is a straight flush with five high", () => {
    const v = evaluate(parseCards("As 2s 3s 4s 5s"));
    expect(v.category).toBe(HandCategory.STRAIGHT_FLUSH);
    expect(v.ranks).toEqual([5]);
  });
  it("wheel straight flush loses to 6-high straight flush", () => {
    const wheel = evaluate(parseCards("As 2s 3s 4s 5s"));
    const six = evaluate(parseCards("2s 3s 4s 5s 6s"));
    expect(compareHands(six, wheel)).toBeGreaterThan(0);
  });
});

describe("evaluate - errors", () => {
  it("throws on fewer than 5 cards", () => {
    expect(() => evaluate(parseCards("Ah Kd 9s 7c"))).toThrow();
  });
  it("throws on duplicate cards", () => {
    expect(() => evaluate(parseCards("Ah Ah 9s 7c 4h"))).toThrow();
  });
});
