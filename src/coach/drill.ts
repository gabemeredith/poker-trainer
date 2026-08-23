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
  /** Stable id of the generated spot (e.g. derived from the cards), for the attempts log. */
  readonly spotId?: string;
  /** Analytics tags (board texture, hand class, ...) attached to the attempts log. */
  readonly tags?: readonly string[];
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

/** Fields for a fixed (non-generated) multiple-choice question. */
export interface StaticQuestionSpec {
  concept: ConceptId;
  prompt: string;
  choices: readonly string[];
  correctIndex: number;
  /** Shown after answering. The same text regardless of the choice made. */
  explain: string;
}

/**
 * Build a `Question` from a fixed spec — used by the placement quiz and by
 * lessons' static comprehension checks so they run through the same ask/score
 * path as generated drills.
 */
export function staticQuestion(spec: StaticQuestionSpec): Question {
  return {
    concept: spec.concept,
    prompt: spec.prompt,
    choices: spec.choices.map((label) => ({ label })),
    correctIndex: spec.correctIndex,
    explain: () => spec.explain,
  };
}
