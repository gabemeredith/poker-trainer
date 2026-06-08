/**
 * Preflop hand notation and range-token expansion.
 *
 * Canonical 169-grid codes:
 *   - pairs:    "TT", "AA"
 *   - suited:   "AKs"  (higher rank first)
 *   - offsuit:  "AKo"  (higher rank first)
 *
 * Range tokens (used by RFI ranges):
 *   - pairs:    "77+" (77..AA), "TT" (single)
 *   - suited:   "ATs+" (ATs..AKs, fixed high card), "JTs" (single), "54s"
 *   - offsuit:  "AQo+" (AQo..AKo, fixed high card), "KQo" (single)
 */

import { type Card, type Rank } from "../cards/card.js";

const RANK_TO_CHAR: Record<Rank, string> = {
  2: "2",
  3: "3",
  4: "4",
  5: "5",
  6: "6",
  7: "7",
  8: "8",
  9: "9",
  10: "T",
  11: "J",
  12: "Q",
  13: "K",
  14: "A",
};

const CHAR_TO_RANK: Record<string, Rank> = {
  "2": 2,
  "3": 3,
  "4": 4,
  "5": 5,
  "6": 6,
  "7": 7,
  "8": 8,
  "9": 9,
  T: 10,
  J: 11,
  Q: 12,
  K: 13,
  A: 14,
};

/** Ranks high to low, used for ordered enumeration. */
const RANKS_DESC: Rank[] = [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];

function rankChar(rank: Rank): string {
  return RANK_TO_CHAR[rank];
}

function parseRankChar(ch: string): Rank {
  const r = CHAR_TO_RANK[ch.toUpperCase()];
  if (r === undefined) {
    throw new Error(`notation: invalid rank char "${ch}".`);
  }
  return r;
}

/**
 * Canonical grid code for a 2-card hand, e.g. "AKs", "AKo", "77". Higher rank is
 * written first for non-pairs.
 */
export function handNotation(a: Card, b: Card): string {
  const hi = a.rank >= b.rank ? a : b;
  const lo = a.rank >= b.rank ? b : a;
  if (hi.rank === lo.rank) {
    return `${rankChar(hi.rank)}${rankChar(lo.rank)}`;
  }
  const suited = hi.suit === lo.suit;
  return `${rankChar(hi.rank)}${rankChar(lo.rank)}${suited ? "s" : "o"}`;
}

/** Expand a single token into its set of canonical grid codes. */
function expandToken(token: string): string[] {
  const t = token.trim();
  if (t.length === 0) return [];

  const plus = t.endsWith("+");
  const core = plus ? t.slice(0, -1) : t;

  // Pair token: "77", "TT", optionally with "+".
  if (core.length === 2 && core[0]!.toUpperCase() === core[1]!.toUpperCase()) {
    const r = parseRankChar(core[0]!);
    if (!plus) return [`${rankChar(r)}${rankChar(r)}`];
    const out: string[] = [];
    for (const rank of RANKS_DESC) {
      if (rank >= r) out.push(`${rankChar(rank)}${rankChar(rank)}`);
    }
    return out;
  }

  // Suited/offsuit token: "ATs", "AQo", optionally "+".
  if (core.length === 3) {
    const hi = parseRankChar(core[0]!);
    const lo = parseRankChar(core[1]!);
    const kind = core[2]!.toLowerCase();
    if (kind !== "s" && kind !== "o") {
      throw new Error(`notation: invalid suited/offsuit token "${token}".`);
    }
    if (hi <= lo) {
      throw new Error(`notation: token "${token}" must have a higher first rank.`);
    }
    if (!plus) return [`${rankChar(hi)}${rankChar(lo)}${kind}`];

    // "+" walks the low card up toward (but not reaching) the high card,
    // keeping the high card fixed: e.g. ATs+ = ATs,AJs,AQs,AKs.
    const out: string[] = [];
    for (let lowRank = lo; lowRank < hi; lowRank++) {
      out.push(`${rankChar(hi)}${rankChar(lowRank as Rank)}${kind}`);
    }
    return out;
  }

  throw new Error(`notation: unrecognized range token "${token}".`);
}

/** Expand a list of range tokens into a deduped set of canonical grid codes. */
export function expandRange(tokens: readonly string[]): Set<string> {
  const set = new Set<string>();
  for (const token of tokens) {
    for (const code of expandToken(token)) {
      set.add(code);
    }
  }
  return set;
}
