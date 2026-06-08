/**
 * Session summary. Builds a plain data object from the session's answer records
 * plus before/after xp and the post-session profile. Returns DATA only — the UI
 * decides how to format it.
 */

import type { ConceptId } from "./concepts.js";
import { level, type PlayerProfile } from "./profile.js";

export interface AnswerRecord {
  concept: ConceptId;
  correct: boolean;
  ms: number;
}

export interface ConceptLine {
  concept: ConceptId;
  attempts: number;
  correct: number;
  accuracy: number;
}

export interface SessionReport {
  total: number;
  correct: number;
  accuracy: number; // 0..1 over the session
  avgMs: number;
  xpGained: number;
  xpAfter: number; // total xp after the session, for the progress bar
  levelBefore: number;
  levelAfter: number;
  leveledUp: boolean;
  streakCurrent: number;
  perConcept: ConceptLine[]; // only concepts touched this session
  weakest: ConceptId | null; // lowest session accuracy among touched (tie -> most attempts), null if none
  bestStreakInSession: number; // longest run of consecutive correct answers this session
}

export function buildSessionReport(args: {
  answers: readonly AnswerRecord[];
  xpBefore: number;
  xpAfter: number;
  profileAfter: PlayerProfile;
}): SessionReport {
  const { answers, xpBefore, xpAfter, profileAfter } = args;

  const total = answers.length;
  let correct = 0;
  let totalMs = 0;
  let bestStreakInSession = 0;
  let run = 0;

  // Per-concept aggregation, preserving first-seen order.
  const order: ConceptId[] = [];
  const byConcept = new Map<ConceptId, { attempts: number; correct: number }>();

  for (const a of answers) {
    if (a.correct) correct += 1;
    totalMs += a.ms;

    if (a.correct) {
      run += 1;
      if (run > bestStreakInSession) bestStreakInSession = run;
    } else {
      run = 0;
    }

    let agg = byConcept.get(a.concept);
    if (!agg) {
      agg = { attempts: 0, correct: 0 };
      byConcept.set(a.concept, agg);
      order.push(a.concept);
    }
    agg.attempts += 1;
    if (a.correct) agg.correct += 1;
  }

  const perConcept: ConceptLine[] = order.map((concept) => {
    const agg = byConcept.get(concept)!;
    return {
      concept,
      attempts: agg.attempts,
      correct: agg.correct,
      accuracy: agg.attempts === 0 ? 0 : agg.correct / agg.attempts,
    };
  });

  // Weakest: lowest session accuracy among touched; tie broken by most attempts.
  let weakest: ConceptId | null = null;
  if (perConcept.length > 0) {
    let best = perConcept[0]!;
    for (const line of perConcept) {
      if (
        line.accuracy < best.accuracy ||
        (line.accuracy === best.accuracy && line.attempts > best.attempts)
      ) {
        best = line;
      }
    }
    weakest = best.concept;
  }

  const levelBefore = level(xpBefore);
  const levelAfter = level(xpAfter);

  return {
    total,
    correct,
    accuracy: total === 0 ? 0 : correct / total,
    avgMs: total === 0 ? 0 : totalMs / total,
    xpGained: xpAfter - xpBefore,
    xpAfter,
    levelBefore,
    levelAfter,
    leveledUp: levelAfter > levelBefore,
    streakCurrent: profileAfter.streak.current,
    perConcept,
    weakest,
    bestStreakInSession,
  };
}
