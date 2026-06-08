import { describe, it, expect } from "vitest";
import { parseCards, cardCode } from "../cards/card.js";
import { outs } from "./outs.js";

function codes(cards: { rank: number; suit: string }[]): string[] {
  return cards.map((c) => cardCode(c as never)).sort();
}

describe("outs - flush draw", () => {
  // Hero "Ah Kh" with nut flush draw + two overcards.
  // Board "Qh 7h 2c"; villain "Qs Jd" has top pair (Queens).
  // The 9 remaining hearts all make the nut flush. Aces/Kings may also win by
  // pairing hero to top pair with top kicker; so count is AT LEAST 9. The key
  // invariant: all 9 remaining hearts are present.
  it("includes all 9 remaining hearts, count >= 9", () => {
    const r = outs(
      parseCards("Ah Kh"),
      parseCards("Qh 7h 2c"),
      parseCards("Qs Jd"),
    );
    expect(r.count).toBeGreaterThanOrEqual(9);

    // 13 hearts total minus Ah, Kh, Qh, 7h already visible = 9 remaining.
    const expectedHearts = ["3h", "4h", "5h", "6h", "8h", "9h", "Th", "Jh"];
    // Note: Qh,7h on board, Ah,Kh in hand -> remaining hearts are
    // 2h 3h 4h 5h 6h 8h 9h Th Jh = 9 cards.
    const allRemHearts = ["2h", ...expectedHearts];
    const outCodes = new Set(r.cards.map(cardCode));
    for (const h of allRemHearts) {
      expect(outCodes.has(h)).toBe(true);
    }
    expect(allRemHearts).toHaveLength(9);
    void codes;
  });
});

describe("outs - open-ended straight draw (clean)", () => {
  // Hero "9h 8h"; board "7s 6c 2d"; villain "As Ah" (overpair of Aces).
  // Hero has an OESD: a Ten or a Five completes the straight.
  // Suits chosen so no flush is possible and pairing up does not beat AA.
  // Outs = four Tens + four Fives = 8.
  it("counts exactly 8 outs: all four Tens and all four Fives", () => {
    const r = outs(
      parseCards("9h 8h"),
      parseCards("7s 6c 2d"),
      parseCards("As Ah"),
    );
    expect(r.count).toBe(8);
    const outCodes = new Set(r.cards.map(cardCode));
    for (const code of [
      "Tc", "Td", "Th", "Ts",
      "5c", "5d", "5h", "5s",
    ]) {
      expect(outCodes.has(code)).toBe(true);
    }
  });
});

describe("outs - gutshot", () => {
  // Hero "9h 8d"; board "7s 5c 2h"; villain "As Ad" (overpair of Aces).
  // Hero needs exactly a Six (inside) to make 5-6-7-8-9. Four Sixes = 4 outs.
  // No flush draw (rainbow-ish), and pairing up does not beat AA.
  it("counts exactly 4 outs: the four Sixes", () => {
    const r = outs(
      parseCards("9h 8d"),
      parseCards("7s 5c 2h"),
      parseCards("As Ad"),
    );
    expect(r.count).toBe(4);
    const outCodes = new Set(r.cards.map(cardCode));
    for (const code of ["6c", "6d", "6h", "6s"]) {
      expect(outCodes.has(code)).toBe(true);
    }
  });
});
