import { describe, expect, it } from "vitest";

import { makeRng } from "../cards/card.js";
import { CONCEPT_IDS, type ConceptId } from "./concepts.js";
import { chooseConcept, conceptWeights, difficultyFor } from "./adaptive.js";
import { emptyProfile, recordAnswer, type PlayerProfile } from "./profile.js";

const NOW = Date.parse("2024-01-10T12:00:00.000Z");

function fresh(): PlayerProfile {
  return emptyProfile(NOW);
}

/** Fill a concept with a fixed correct-rate at a fixed speed. */
function train(p: PlayerProfile, concept: ConceptId, n: number, correctFrac: number, ms = 1000): void {
  const correctCount = Math.round(n * correctFrac);
  for (let i = 0; i < n; i++) {
    recordAnswer(p, concept, i < correctCount, ms, NOW);
  }
}

describe("conceptWeights", () => {
  it("all weights > 0", () => {
    const p = fresh();
    const w = conceptWeights(p, CONCEPT_IDS);
    for (const id of CONCEPT_IDS) {
      expect(w[id]).toBeGreaterThan(0);
    }
  });

  it("an unseen concept outweighs a mastered one", () => {
    const p = fresh();
    train(p, "pot-odds", 20, 1.0); // mastered
    const w = conceptWeights(p, CONCEPT_IDS);
    expect(w["equity-outs"]).toBeGreaterThan(w["pot-odds"]); // equity-outs unseen
  });

  it("low recent accuracy outweighs high accuracy with equal attempts", () => {
    const p = fresh();
    train(p, "pot-odds", 20, 0.9); // strong
    train(p, "decision", 20, 0.2); // weak
    const w = conceptWeights(p, CONCEPT_IDS);
    expect(w.decision).toBeGreaterThan(w["pot-odds"]);
  });
});

describe("chooseConcept", () => {
  it("is deterministic for a fixed seed and only returns available concepts", () => {
    const p = fresh();
    train(p, "pot-odds", 20, 0.9);
    const available: ConceptId[] = ["pot-odds", "decision"];
    const a = chooseConcept(p, available, makeRng(42));
    const b = chooseConcept(p, available, makeRng(42));
    expect(a).toBe(b);
    expect(available).toContain(a);
  });

  it("picks the weak concept more often than the strong one over many draws", () => {
    const p = fresh();
    train(p, "pot-odds", 20, 0.95); // strong
    train(p, "decision", 20, 0.1); // weak
    const available: ConceptId[] = ["pot-odds", "decision"];
    const rng = makeRng(12345);
    let weak = 0;
    let strong = 0;
    for (let i = 0; i < 2000; i++) {
      const pick = chooseConcept(p, available, rng);
      if (pick === "decision") weak += 1;
      else strong += 1;
    }
    expect(weak).toBeGreaterThan(strong);
  });

  it("throws on empty available", () => {
    expect(() => chooseConcept(fresh(), [], makeRng(1))).toThrow();
  });
});

describe("difficultyFor", () => {
  it("unseen concept starts at 0.3", () => {
    expect(difficultyFor(fresh(), "preflop")).toBe(0.3);
  });

  it("tracks recent accuracy for a seen concept", () => {
    const p = fresh();
    train(p, "pot-odds", 20, 0.75);
    expect(difficultyFor(p, "pot-odds")).toBeCloseTo(0.75, 5);
  });
});
