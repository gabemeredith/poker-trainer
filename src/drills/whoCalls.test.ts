import { describe, expect, it } from "vitest";

import { type Card, makeRng, parseCards } from "../cards/card.js";
import { boardTextureTags, heroHandClass, spotId } from "../poker/river.js";
import {
  buildWhoCallsSpot,
  classGroups,
  gradeWhoCalls,
  partitionScore,
  renderWhoCallsPanel,
  whoCallsDrill,
  type WhoCallsReport,
  type WhoCallsSpot,
} from "./whoCalls.js";

/** Parse "As Kd" into a single combo (2-card array). */
function combo(codes: string): Card[] {
  return parseCards(codes);
}

describe("partitionScore", () => {
  it("scores identical sets as 1", () => {
    const a = [combo("As Kd"), combo("Qh Qc")];
    const b = [combo("As Kd"), combo("Qh Qc")];
    expect(partitionScore(a, b)).toBe(1);
  });

  it("scores disjoint sets as 0", () => {
    const a = [combo("As Kd")];
    const b = [combo("Qh Qc")];
    expect(partitionScore(a, b)).toBe(0);
  });

  it("scores a half overlap as 1/3 (|A∩B|=1, |A∪B|=3)", () => {
    const a = [combo("As Kd"), combo("Qh Qc")];
    const b = [combo("As Kd"), combo("Jh Js")];
    expect(partitionScore(a, b)).toBeCloseTo(1 / 3, 10);
  });

  it("scores both empty as 1", () => {
    expect(partitionScore([], [])).toBe(1);
  });

  it("is order-independent", () => {
    const a = [combo("Qh Qc"), combo("As Kd")];
    const b = [combo("As Kd"), combo("Jh Js"), combo("Qh Qc")];
    const forward = partitionScore(a, b);
    const reversed = partitionScore([...a].reverse(), [...b].reverse());
    expect(reversed).toBe(forward);
  });
});

describe("classGroups", () => {
  // Board: 9h 5c 2d 7s 3h. Top board rank is 9, two hearts live.
  const board = parseCards("9h 5c 2d 7s 3h");
  const hero = parseCards("Ad Ac"); // irrelevant to classGroups, just needs to be dead-clean

  function makeSpot(range: Card[][]): WhoCallsSpot {
    return {
      hero,
      board,
      pot: 100,
      bet: 67,
      archetypeId: "wide",
      archetypeLabel: "wide",
      range,
      modelCall: range,
    };
  }

  it("partitions the range exactly, in fixed order, with a top-pair combo landing in value", () => {
    const valueCombo = combo("9d 8d"); // pairs the 9, top pair
    const weakPairCombo = combo("6h 6s"); // underpair
    const drawCombo = combo("Jh Th"); // 4 hearts + gutshot, busted on the river
    const airCombo = combo("Kd Qc"); // no pair, no draw

    const range = [valueCombo, weakPairCombo, drawCombo, airCombo];
    const groups = classGroups(makeSpot(range));

    expect(groups.map((g) => g.id)).toEqual(["value", "weak_pair", "draw", "air"]);

    // Union of combos across groups equals the range, no combo in two groups.
    const seen = new Set<string>();
    let total = 0;
    for (const g of groups) {
      for (const c of g.combos) {
        const key = c.map((card) => `${card.rank}${card.suit}`).sort().join(",");
        expect(seen.has(key)).toBe(false);
        seen.add(key);
        total++;
      }
    }
    expect(total).toBe(range.length);

    const valueGroup = groups.find((g) => g.id === "value")!;
    expect(valueGroup.combos).toEqual([valueCombo]);
    expect(valueGroup.label).toBe("Top pair or better");
  });

  it("omits empty groups", () => {
    const valueCombo = combo("9d 8d");
    const airCombo = combo("Kd Qc");
    const groups = classGroups(makeSpot([valueCombo, airCombo]));
    expect(groups.map((g) => g.id)).toEqual(["value", "air"]);
  });
});

describe("buildWhoCallsSpot", () => {
  it("holds invariants over several seeds and difficulties", () => {
    for (let seed = 1; seed <= 12; seed++) {
      for (const difficulty of [0, 0.5, 1]) {
        const spot = buildWhoCallsSpot(makeRng(seed * 97 + difficulty * 13), difficulty);
        expect(spot.range.length).toBeGreaterThanOrEqual(30);
        expect(spot.modelCall.length).toBeGreaterThan(0);
        expect(spot.modelCall.length).toBeLessThan(spot.range.length);
        expect(spot.bet).toBe(Math.round(spot.pot * (2 / 3)));
        expect(spot.hero.length).toBe(2);
        expect(spot.board.length).toBe(5);
      }
    }
  });
});

describe("gradeWhoCalls", () => {
  // Hand-constructed spot with hand-checkable numbers.
  // Hero: KK, overpair to a 9-high, non-paired, disconnected board.
  const hero = parseCards("Kd Kc");
  const board = parseCards("9h 5c 2d 7s 3h");

  const qq = combo("Qh Qc"); // hero beats (K > Q pair)
  const topPair98 = combo("9d 8d"); // hero beats (K pair > 9 pair)
  const sixes = combo("6h 6s"); // hero beats (K pair > 6 pair)
  const fours = combo("4c 4s"); // hero beats (K pair > 4 pair)
  const aa = combo("Ac Ad"); // beats hero (A > K pair)

  const range = [qq, topPair98, sixes, fours, aa];
  const modelCall = [qq, topPair98, aa]; // model: value hands call, weak pairs fold

  const spot: WhoCallsSpot = {
    hero,
    board,
    pot: 100,
    bet: 70,
    archetypeId: "wide",
    archetypeLabel: "wide",
    range,
    modelCall,
  };

  it("computes rangeScore, beatFoldPct, beatenCallPct by hand", () => {
    // userCall differs from modelCall: user thinks sixes call too, but misses AA.
    const userCall = [qq, topPair98, sixes];
    const report = gradeWhoCalls(spot, userCall, "bet");

    // |A∩B| = {QQ, 98} = 2, |A∪B| = {QQ, 98, 66, AA} = 4.
    expect(report.rangeScore).toBeCloseTo(2 / 4, 10);

    // Hero beats QQ, 98, 66, 44 (4 combos). Of those, folds (not in modelCall)
    // are 66 and 44 -> 2/4 = 50%.
    expect(report.beatFoldPct).toBeCloseTo(0.5, 10);

    // Hero is beaten only by AA (1 combo), which is in modelCall -> 100%.
    expect(report.beatenCallPct).toBeCloseTo(1, 10);
  });

  it("computes user EVs from the user's own partition, distinct from the model's", () => {
    const userCall = [qq, topPair98, sixes]; // different from modelCall
    const report = gradeWhoCalls(spot, userCall, "bet");
    expect(report.userEvBet).not.toBeCloseTo(report.modelEvBet, 6);
  });

  it("flips consistent with the chosen action", () => {
    const userCall = [qq, topPair98, sixes];
    const report = gradeWhoCalls(spot, userCall, "bet");
    const opposite = report.userBestAction === "bet" ? "check" : "bet";

    const matching = gradeWhoCalls(spot, userCall, report.userBestAction);
    const mismatching = gradeWhoCalls(spot, userCall, opposite);

    expect(matching.consistent).toBe(true);
    expect(mismatching.consistent).toBe(false);
  });
});

describe("whoCallsDrill.generate", () => {
  it("produces 4 unique ascending choices with a correctIndex matching the recomputed fold frequency", () => {
    const seed = 4242;
    const difficulty = 0.6;

    const spot = buildWhoCallsSpot(makeRng(seed), difficulty);
    const expectedFoldFreq = 1 - spot.modelCall.length / spot.range.length;
    const expectedPct = Math.round(expectedFoldFreq * 100);

    const question = whoCallsDrill.generate({ rng: makeRng(seed), difficulty });

    expect(question.choices.length).toBe(4);
    const pcts = question.choices.map((c) => Number.parseInt(c.label, 10));
    expect(new Set(pcts).size).toBe(4);
    expect(pcts).toEqual([...pcts].sort((a, b) => a - b));
    expect(pcts[question.correctIndex]).toBe(expectedPct);

    expect(question.spotId).toBe(spotId(spot.hero, spot.board));
    expect(question.tags).toEqual([...boardTextureTags(spot.board), heroHandClass(spot.hero, spot.board)]);
  });

  it("holds across multiple seeds", () => {
    for (let seed = 1; seed <= 8; seed++) {
      const difficulty = seed % 2 === 0 ? 0.2 : 0.8;
      const spot = buildWhoCallsSpot(makeRng(seed), difficulty);
      const expectedPct = Math.round((1 - spot.modelCall.length / spot.range.length) * 100);

      const question = whoCallsDrill.generate({ rng: makeRng(seed), difficulty });
      const pcts = question.choices.map((c) => Number.parseInt(c.label, 10));

      expect(new Set(pcts).size).toBe(4);
      expect(pcts[question.correctIndex]).toBe(expectedPct);
    }
  });
});

describe("renderWhoCallsPanel", () => {
  const report: WhoCallsReport = {
    rangeScore: 0.78,
    userEvBet: -3.1,
    userEvCheck: 11.4,
    userBestAction: "check",
    consistent: true,
    modelEvBet: -8.2,
    modelEvCheck: 11.4,
    modelBestAction: "check",
    beatFoldPct: 0.84,
    beatenCallPct: 0.96,
  };

  it("includes rounded percentages and labels", () => {
    const panel = renderWhoCallsPanel(report, 120, 80, "check");
    expect(panel).toContain("Range accuracy:");
    expect(panel).toContain("78%");
    expect(panel).toContain("Of hands you BEAT:");
    expect(panel).toContain("84% fold");
    expect(panel).toContain("Of hands that BEAT you:");
    expect(panel).toContain("96% call");
  });

  it("includes EVs to one decimal and the bet size", () => {
    const panel = renderWhoCallsPanel(report, 120, 80, "check");
    expect(panel).toContain("EV(bet 80)");
    expect(panel).toContain("-8.2");
    expect(panel).toContain("+11.4");
    expect(panel).toContain("-3.1");
  });

  it("states consistency with the chosen action", () => {
    const consistentPanel = renderWhoCallsPanel(report, 120, 80, "check");
    expect(consistentPanel).toContain("matches your own range read");

    const inconsistentReport: WhoCallsReport = { ...report, consistent: false };
    const inconsistentPanel = renderWhoCallsPanel(inconsistentReport, 120, 80, "bet");
    expect(inconsistentPanel).toContain("contradicts the range you built");
  });
});
