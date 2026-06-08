import { describe, it, expect } from "vitest";
import {
  cardCode,
  cardId,
  cardLabel,
  makeDeck,
  makeRng,
  parseCard,
  parseCards,
  shuffle,
} from "./card.js";

describe("parseCard", () => {
  it("parses rank and suit", () => {
    expect(parseCard("As")).toEqual({ rank: 14, suit: "s" });
    expect(parseCard("Td")).toEqual({ rank: 10, suit: "d" });
    expect(parseCard("2c")).toEqual({ rank: 2, suit: "c" });
  });

  it("is case-insensitive on rank and tolerant of whitespace", () => {
    expect(parseCard(" kh ")).toEqual({ rank: 13, suit: "h" });
  });

  it("rejects malformed codes", () => {
    expect(() => parseCard("A")).toThrow();
    expect(() => parseCard("1s")).toThrow();
    expect(() => parseCard("Ax")).toThrow();
  });
});

describe("parseCards", () => {
  it("parses a space-separated list", () => {
    expect(parseCards("As Kd 7h")).toHaveLength(3);
  });
});

describe("formatting", () => {
  it("round-trips card codes", () => {
    expect(cardCode(parseCard("Qh"))).toBe("Qh");
  });

  it("renders unicode labels", () => {
    expect(cardLabel(parseCard("As"))).toBe("A♠");
    expect(cardLabel(parseCard("Td"))).toBe("T♦");
  });
});

describe("cardId", () => {
  it("is unique across the whole deck", () => {
    const ids = new Set(makeDeck().map(cardId));
    expect(ids.size).toBe(52);
  });
});

describe("makeDeck", () => {
  it("contains 52 distinct cards", () => {
    const deck = makeDeck();
    expect(deck).toHaveLength(52);
    expect(new Set(deck.map(cardCode)).size).toBe(52);
  });
});

describe("shuffle + makeRng", () => {
  it("is a permutation (no cards lost or duplicated)", () => {
    const deck = makeDeck();
    const shuffled = shuffle(deck, makeRng(123));
    expect(shuffled).toHaveLength(52);
    expect(new Set(shuffled.map(cardCode))).toEqual(new Set(deck.map(cardCode)));
  });

  it("is deterministic for a given seed", () => {
    const a = shuffle(makeDeck(), makeRng(42)).map(cardCode);
    const b = shuffle(makeDeck(), makeRng(42)).map(cardCode);
    expect(a).toEqual(b);
  });

  it("differs across seeds", () => {
    const a = shuffle(makeDeck(), makeRng(1)).map(cardCode);
    const b = shuffle(makeDeck(), makeRng(2)).map(cardCode);
    expect(a).not.toEqual(b);
  });

  it("does not mutate the input", () => {
    const deck = makeDeck();
    const before = deck.map(cardCode);
    shuffle(deck, makeRng(7));
    expect(deck.map(cardCode)).toEqual(before);
  });
});
