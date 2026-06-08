/**
 * The drill contract. Every concept drill (built in a later PR) implements
 * `Drill` and produces a `Question`. The answer model is intentionally uniform
 * — a single multiple-choice pick — so the UI stays trivial and the scoring
 * path is the same for every concept.
 */

import type { ConceptId } from "./concepts.js";

export interface Choice {
  readonly label: string;
}

export interface Question {
  readonly concept: ConceptId;
  /** Multi-line string the UI prints: scenario, board, hand, the question. */
  readonly prompt: string;
  /** 2–5 options the player picks among. */
  readonly choices: readonly Choice[];
  /** Index into choices of the correct answer. */
  readonly correctIndex: number;
  /** Feedback shown after answering, given what the player chose. Should teach the "why". */
  explain(chosenIndex: number): string;
}

export interface DrillContext {
  readonly rng: () => number; // seedable; use for all randomness
  /** 0..1 difficulty knob the adaptive layer supplies (0 = easy, 1 = hard). */
  readonly difficulty: number;
}

export interface Drill {
  readonly concept: ConceptId;
  readonly name: string;
  generate(ctx: DrillContext): Question;
}

export type DrillRegistry = Record<ConceptId, Drill>;

/** True if `chosenIndex` is the question's correct answer. */
export function isCorrect(q: Question, chosenIndex: number): boolean {
  return chosenIndex === q.correctIndex;
}
