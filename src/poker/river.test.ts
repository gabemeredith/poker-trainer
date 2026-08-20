import { describe, expect, it } from "vitest";

import { parseCards } from "../cards/card.js";
import {
  betEv,
  blockerScore,
  boardTextureTags,
  callingCombos,
  heroHandClass,
  riverEquityVsRange,
  spotId,
} from "./river.js";

// A neutral, non-paired, unconnected river board reused across several tests
// so the reasoning stays simple: 2h 7c 9s Td Qh.
const NEUTRAL_BOARD = parseCards("2h 7c 9s Td Qh");

describe("riverEquityVsRange", () => {
  it("gives equity 1 when hero holds the nuts (a straight beats any pair-or-worse)", () => {
    // Jh8h + board makes 8-9-T-J-Q, a straight (category STRAIGHT). Category
    // dominates the packed score (one category step outweighs every possible
    // tiebreak), so hero beats any range combo that isn't itself a straight
    // or better — no need to reason about kickers.
    const hero = parseCards("Jh 8h");
    const range = [
      parseCards("Ac Kc"), // high card
      parseCards("3c 3d"), // pair of threes
      parseCards("9d 9c"), // trips nines (pairs board's 9s)
    ];
    const result = riverEquityVsRange(hero, NEUTRAL_BOARD, range);
    expect(result.equity).toBe(1);
    expect(result.beatsWeight).toBe(3);
    expect(result.losesWeight).toBe(0);
    expect(result.tiesWeight).toBe(0);
    expect(result.totalWeight).toBe(3);
  });

  it("gives equity 0 when hero is drawing dead (high card vs any pair-or-better)", () => {
    const hero = parseCards("3c 4d"); // high card only, no pair with the board
    const range = [
      parseCards("Ac Ad"),
      parseCards("Kc Kd"),
      parseCards("9d 9c"), // trips nines
    ];
    const result = riverEquityVsRange(hero, NEUTRAL_BOARD, range);
    expect(result.equity).toBe(0);
    expect(result.beatsWeight).toBe(0);
    expect(result.losesWeight).toBe(3);
    expect(result.totalWeight).toBe(3);
  });

  it("splits the pot 50/50 on an exact tie", () => {
    // Hero's best 5: A K Q T 9 (high card). Ah Ks makes the identical top 5
    // using the same board cards, so it's a dead-even chop.
    const hero = parseCards("Ac Kd");
    const range = [parseCards("Ah Ks")];
    const result = riverEquityVsRange(hero, NEUTRAL_BOARD, range);
    expect(result.equity).toBe(0.5);
    expect(result.tiesWeight).toBe(1);
    expect(result.totalWeight).toBe(1);
  });

  it("filters out range combos that collide with hero's cards", () => {
    const hero = parseCards("As Kd");
    const range = [
      parseCards("As Qc"), // collides with hero's As
      parseCards("3c 3d"), // live
    ];
    const result = riverEquityVsRange(hero, NEUTRAL_BOARD, range);
    expect(result.totalWeight).toBe(1);
    // Pocket pair beats hero's ace-high by category alone.
    expect(result.losesWeight).toBe(1);
  });

  it("throws a helpful error when the board isn't exactly 5 cards", () => {
    const hero = parseCards("As Kd");
    const board = parseCards("2h 7c 9s Td"); // only 4 cards
    expect(() => riverEquityVsRange(hero, board, [parseCards("3c 3d")])).toThrow(/5 cards/);
  });

  it("throws when the range is empty", () => {
    const hero = parseCards("As Kd");
    expect(() => riverEquityVsRange(hero, NEUTRAL_BOARD, [])).toThrow(/empty/);
  });

  it("throws when every range combo collides with hero or the board", () => {
    const hero = parseCards("As Kd");
    const range = [parseCards("As Kd")]; // exactly hero's own cards
    expect(() => riverEquityVsRange(hero, NEUTRAL_BOARD, range)).toThrow(/empty/);
  });
});

describe("callingCombos", () => {
  const board = parseCards("Kh 8h 3c 5d 2s");

  it("keeps a top-pair combo", () => {
    const topPair = parseCards("Kd Qc");
    const kept = callingCombos([topPair], board);
    expect(kept.length).toBe(1);
  });

  it("drops an air combo with no pair or draw", () => {
    const airCombo = parseCards("Ac Qd");
    const kept = callingCombos([airCombo], board);
    expect(kept.length).toBe(0);
  });

  it("keeps value and weak pairs together, drops air", () => {
    const topPair = parseCards("Kd Qc");
    const weakPair = parseCards("5c 4d"); // pairs the board's 5
    const air = parseCards("Ac Qd");
    const kept = callingCombos([topPair, weakPair, air], board);
    expect(kept.length).toBe(2);
    expect(kept).toContainEqual(topPair);
    expect(kept).toContainEqual(weakPair);
  });
});

describe("blockerScore", () => {
  const callRange = [parseCards("As Qc"), parseCards("Ac Kh"), parseCards("2h 3h")];

  it("counts only combos that literally contain one of the candidate's exact cards", () => {
    // As blocks the first combo (shares As); it does NOT block the second
    // combo just because that combo also holds an ace of a different suit —
    // card removal is about specific cards, not ranks.
    const candidate = parseCards("As Kd");
    expect(blockerScore(candidate, callRange)).toBe(1);
  });

  it("scores 0 when the candidate shares no card with any combo", () => {
    const candidate = parseCards("2c 3d");
    expect(blockerScore(candidate, callRange)).toBe(0);
  });

  it("orders two candidates by how many combos they block", () => {
    const bigBlocker = parseCards("As Kd"); // blocks 1 (As Qc)
    const noBlocker = parseCards("2c 3d"); // blocks 0
    const scoreBig = blockerScore(bigBlocker, callRange);
    const scoreNone = blockerScore(noBlocker, callRange);
    expect(scoreBig).toBeGreaterThan(scoreNone);
  });
});

describe("boardTextureTags", () => {
  it("tags a board with a duplicated rank as paired, and an all-distinct board as not", () => {
    const paired = parseCards("Kh Kd 8c 3s 5h");
    const unpaired = parseCards("2h 5d 8c Js Kh");
    expect(boardTextureTags(paired)).toContain("paired");
    expect(boardTextureTags(unpaired)).not.toContain("paired");
  });

  it("tags 4+ of one suit as monotone, and a spread-suit board as not", () => {
    const monotone = parseCards("Kh 8h 3h 5h 2c"); // 4 hearts
    const spread = parseCards("2h 5d 8c Js Kh"); // at most 2 of any suit
    expect(boardTextureTags(monotone)).toContain("monotone");
    expect(boardTextureTags(spread)).not.toContain("monotone");
  });

  it("tags exactly 3 of one suit as two_tone, and never alongside monotone", () => {
    const twoTone = parseCards("Kh 8h 3h 5c 2c"); // 3 hearts, 2 clubs
    const monotone = parseCards("Kh 8h 3h 5h 2c");
    expect(boardTextureTags(twoTone)).toContain("two_tone");
    expect(boardTextureTags(monotone)).not.toContain("two_tone");
  });

  it("tags a spread-suit board as rainbow, and a monotone board as not", () => {
    const spread = parseCards("2h 5d 8c Js Kh");
    const monotone = parseCards("Kh 8h 3h 5h 2c");
    expect(boardTextureTags(spread)).toContain("rainbow");
    expect(boardTextureTags(monotone)).not.toContain("rainbow");
  });

  it("tags a board topping out at an Ace as ace_high, and a King-high board as not", () => {
    const aceHigh = parseCards("Ah 9d 4c 7s 2h");
    const kingHigh = parseCards("2h 5d 8c Js Kh");
    expect(boardTextureTags(aceHigh)).toContain("ace_high");
    expect(boardTextureTags(kingHigh)).not.toContain("ace_high");
  });

  it("tags 3+ ranks within a 5-rank window as connected, and a spread board as not", () => {
    const connected = parseCards("9h 8d 7c 2s 3h"); // 9,8,7 within [5,9]
    const spread = parseCards("2h 5d 8c Js Kh"); // no window has 3 ranks
    expect(boardTextureTags(connected)).toContain("connected");
    expect(boardTextureTags(spread)).not.toContain("connected");
  });

  it("can be both paired and ace_high at once", () => {
    const board = parseCards("Ah Ad 8c 3s 5h");
    const tags = boardTextureTags(board);
    expect(tags).toContain("paired");
    expect(tags).toContain("ace_high");
  });
});

describe("heroHandClass", () => {
  const board = parseCards("Kh 8h 3c 5d 2s"); // top=K, second=8, third=5

  it("two_pair_plus: reports two_pair_plus even though hero also has top pair (precedence)", () => {
    // Kd pairs the top board card, 8s pairs the board's 8 too => two pair.
    const hero = parseCards("Kd 8s");
    expect(heroHandClass(hero, board)).toBe("two_pair_plus");
  });

  it("overpair: pocket pair above the top board rank", () => {
    const hero = parseCards("Qc Qd");
    const lowBoard = parseCards("Th 8h 3c 5d 2s");
    expect(heroHandClass(hero, lowBoard)).toBe("overpair");
  });

  it("top_pair_good_kicker: pairs the top board rank with a T+ kicker", () => {
    const hero = parseCards("Kd Ac");
    expect(heroHandClass(hero, board)).toBe("top_pair_good_kicker");
  });

  it("top_pair_weak_kicker: pairs the top board rank with a kicker below T", () => {
    const hero = parseCards("Kd 6c");
    expect(heroHandClass(hero, board)).toBe("top_pair_weak_kicker");
  });

  it("second_pair: pairs the second-highest distinct board rank", () => {
    const hero = parseCards("8d 4c");
    expect(heroHandClass(hero, board)).toBe("second_pair");
  });

  it("weak_pair: a pocket pair below the top board rank", () => {
    const hero = parseCards("4c 4d");
    expect(heroHandClass(hero, board)).toBe("weak_pair");
  });

  it("weak_pair: a hole card pairing a board rank that's neither top nor second", () => {
    const hero = parseCards("5c 4d"); // pairs the board's 5 (third-highest)
    expect(heroHandClass(hero, board)).toBe("weak_pair");
  });

  it("busted_draw: a missed 4-flush using hero's own suited cards", () => {
    const hero = parseCards("Ah Kh");
    const flushBoard = parseCards("9h 4h 2c 5d Qc"); // 4 hearts total, no pair
    expect(heroHandClass(hero, flushBoard)).toBe("busted_draw");
  });

  it("busted_draw: 4 ranks inside a 5-rank window with no made straight", () => {
    const hero = parseCards("6c 5d");
    const straightyBoard = parseCards("9h 8h 2c Kc Qd"); // 5,6,8,9 within [5,9]
    expect(heroHandClass(hero, straightyBoard)).toBe("busted_draw");
  });

  it("air: no pair, no flush count, no tight rank window", () => {
    const hero = parseCards("4c 7d");
    const spreadBoard = parseCards("2h 6d 9c Qs Kd");
    expect(heroHandClass(hero, spreadBoard)).toBe("air");
  });
});

describe("betEv", () => {
  it("matches the hand-checked example: pot 100, bet 50, 2 of 4 combos fold, 0.5 equity vs the 2 callers", () => {
    // Hero: pair of Queens, kickers J, T, 9.
    const hero = parseCards("Qc Jd");
    const board = NEUTRAL_BOARD; // 2h 7c 9s Td Qh

    // Calling range (2 combos): hero loses to one, beats the other => 0.5 equity.
    const loses = parseCards("Qd Ac"); // pair of Qs, kicker Ace beats hero's kicker Jack
    const beats = parseCards("8d 8c"); // pocket 8s, lower pair rank than hero's Qs
    const callRange = [loses, beats];

    // Extra "fold" combos (not in callRange): one hero clearly beats, one ties.
    const foldBeats = parseCards("3d 4c"); // high card, loses to hero's pair by category
    const foldTies = parseCards("Qs Jh"); // identical pair-of-Qs-with-J-T-9 as hero => tie

    const range = [foldBeats, foldTies, loses, beats];

    const pot = 100;
    const bet = 50;
    const result = betEv(hero, board, range, callRange, pot, bet);

    expect(result.foldWeight).toBe(2);
    expect(result.callWeight).toBe(2);
    expect(result.foldFreq).toBe(0.5);
    expect(result.eqVsCall).not.toBeNull();
    expect(result.eqVsCall!.equity).toBe(0.5);

    // F = 0.5; evBet = 0.5*100 + 0.5*(0.5*200 - 50) = 50 + 25 = 75.
    expect(result.evBet).toBe(75);

    // eqTotal over all 4: beats (foldBeats, beats) = 2, ties (foldTies) = 1,
    // loses (loses) = 1 => (2 + 0.5) / 4 = 0.625. evCheck = 0.625 * 100 = 62.5.
    expect(result.evCheck).toBe(62.5);
  });

  it("when callRange is empty, evBet equals pot and eqVsCall is null", () => {
    const hero = parseCards("Qc Jd");
    const board = NEUTRAL_BOARD;
    const range = [parseCards("3d 4c")];
    const result = betEv(hero, board, range, [], 100, 50);

    expect(result.callWeight).toBe(0);
    expect(result.foldWeight).toBe(1);
    expect(result.eqVsCall).toBeNull();
    expect(result.evBet).toBe(100);
  });
});

describe("spotId", () => {
  it("formats as heroCodes|boardCodes with no separators", () => {
    const hero = parseCards("As Kd");
    const board = parseCards("2h 7c 9s Td Qh");
    expect(spotId(hero, board)).toBe("AsKd|2h7c9sTdQh");
  });
});
