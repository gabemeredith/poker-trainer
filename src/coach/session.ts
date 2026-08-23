/**
 * Session planning: a training session is a sequence of timed segments, each
 * drilling one concept for N minutes. This module is pure data + parsing, no
 * I/O and no clocks, the CLI layer runs the actual timers (see
 * ui/countdown.ts and ui/timedSelect.ts) and walks the segments produced here.
 */

import { CONCEPT_IDS, type ConceptId } from "./concepts.js";

export interface SessionSegment {
  readonly concept: ConceptId;
  readonly minutes: number;
}

/**
 * The default warm-up session: pot odds and decisions first (the fundamentals),
 * then the river-reading concepts (hand-buckets, blockers) which need more time
 * per rep. 2 + 2 + 3 + 3 = 10 minutes total.
 */
export const DEFAULT_SESSION: readonly SessionSegment[] = [
  { concept: "pot-odds", minutes: 2 },
  { concept: "decision", minutes: 2 },
  { concept: "hand-buckets", minutes: 3 },
  { concept: "blockers", minutes: 3 },
];

const CONCEPT_ID_SET = new Set<string>(CONCEPT_IDS);

/**
 * Parse a compact session spec like "pot-odds:3,hand-buckets:5" into segments.
 * Each comma-separated token is "<conceptId>:<minutes>", with optional
 * whitespace around commas, colons, and values. Throws a descriptive error
 * (naming the bad token, and the valid concept ids when relevant) rather than
 * returning a partial result.
 */
export function parseSessionSpec(spec: string): SessionSegment[] {
  const tokens = spec
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

  if (tokens.length === 0) {
    throw new Error(
      'Session spec is empty. Expected something like "pot-odds:3,hand-buckets:5".',
    );
  }

  return tokens.map((token) => parseSegment(token));
}

function parseSegment(token: string): SessionSegment {
  const parts = token.split(":");
  if (parts.length !== 2) {
    throw new Error(
      `Bad session segment "${token}". Expected the form "<concept>:<minutes>".`,
    );
  }

  const conceptRaw = parts[0]!.trim();
  const minutesRaw = parts[1]!.trim();

  if (!CONCEPT_ID_SET.has(conceptRaw)) {
    throw new Error(
      `Unknown concept "${conceptRaw}" in "${token}". Valid concepts: ${CONCEPT_IDS.join(", ")}.`,
    );
  }

  const minutes = Number(minutesRaw);
  if (!Number.isFinite(minutes) || minutes <= 0) {
    throw new Error(
      `Bad minutes "${minutesRaw}" in "${token}". Minutes must be a positive number, e.g. 3 or 0.5.`,
    );
  }

  return { concept: conceptRaw as ConceptId, minutes };
}

/** Render a number without a trailing ".0"; e.g. 2 -> "2", 1.5 -> "1.5". */
function formatMinutes(minutes: number): string {
  return `${minutes}`;
}

/**
 * Human-readable summary of a session plan, e.g.
 * "pot-odds 3m + hand-buckets 5m (8m total)".
 */
export function describeSession(segments: readonly SessionSegment[]): string {
  const total = segments.reduce((sum, s) => sum + s.minutes, 0);
  const parts = segments.map((s) => `${s.concept} ${formatMinutes(s.minutes)}m`);
  return `${parts.join(" + ")} (${formatMinutes(total)}m total)`;
}
