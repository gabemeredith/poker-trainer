/**
 * River decision math: the board is complete, no more cards are coming, so
 * hero's equity against any range is an exact enumeration rather than a Monte
 * Carlo estimate. This module is the shared foundation for every river-facing
 * drill (hand-bucket reads, "who calls this bet", blocker reasoning): it turns
 * a hero hand + 5-card board + villain range into hard numbers instead of
 * vibes.
 *
 * Two modeling choices are pinned here so every drill agrees on the same
 * story:
 *
 *  - The *calling range* model (`callingCombos`) says a combo continues iff it
 *    is value (top pair or better, per `classifyCombo`) or a weak pair.
 *    Busted draws and pure air fold to a river bet, there is no more equity to
 *    chase, only bluff-catching, which is out of scope for this module.
 *  - `heroHandClass` buckets hero's own hand into the coarse categories a
 *    human actually reasons in at the table (overpair vs top pair vs second
 *    pair vs air), not just the raw hand category.
 */

import { type Card, type Rank, cardCode, cardId } from "../cards/card.js";
import { HandCategory, evaluate } from "./evaluator.js";
import { classifyCombo } from "./range.js";

export interface RiverEquity {
  equity: number; // exact (beats + ties/2) / total over the range, in [0,1]
  beatsWeight: number; // count of range combos hero beats on this river
  losesWeight: number;
  tiesWeight: number;
  totalWeight: number;
}

/** Unordered key for a 2-card combo, for membership/collision checks. */
function comboKey(combo: Card[]): string {
  const ids = combo.map(cardId).sort((a, b) => a - b);
  return ids.join(",");
}

/**
 * Hero's exact equity against every combo in `range` on a completed (5-card)
 * board. No sampling: every remaining combo is scored once and weighted
 * equally, so the result is deterministic given the same range.
 */
export function riverEquityVsRange(hero: Card[], board: Card[], range: Card[][]): RiverEquity {
  if (hero.length !== 2) {
    throw new Error(`riverEquityVsRange: hero must have exactly 2 cards, got ${hero.length}.`);
  }
  if (board.length !== 5) {
    throw new Error(
      `riverEquityVsRange: board must have exactly 5 cards (the river is complete), got ${board.length}.`,
    );
  }

  const deadIds = new Set([...hero, ...board].map(cardId));
  const liveRange = range.filter((combo) => combo.every((c) => !deadIds.has(cardId(c))));
  if (liveRange.length === 0) {
    throw new Error(
      "riverEquityVsRange: the range is empty after removing combos that collide with hero or the board.",
    );
  }

  const heroScore = evaluate([...hero, ...board]).score;

  let beatsWeight = 0;
  let losesWeight = 0;
  let tiesWeight = 0;
  for (const combo of liveRange) {
    const comboScore = evaluate([...combo, ...board]).score;
    if (heroScore > comboScore) beatsWeight++;
    else if (heroScore < comboScore) losesWeight++;
    else tiesWeight++;
  }

  const totalWeight = beatsWeight + losesWeight + tiesWeight;
  const equity = (beatsWeight + tiesWeight * 0.5) / totalWeight;

  return { equity, beatsWeight, losesWeight, tiesWeight, totalWeight };
}

/**
 * The river calling model, the single source of truth for "who calls a bet":
 * a combo calls iff `classifyCombo` marks it as value (top pair or better) or
 * a weak pair. Busted draws and air fold, on the river there is no more
 * equity to realize, so a rational range only continues with made hands.
 */
export function callingCombos(range: Card[][], board: Card[]): Card[][] {
  return range.filter((combo) => {
    const c = classifyCombo(combo, board);
    return c.value || c.weakPair;
  });
}

/**
 * How many combos in `callRange` are removed if hero is known to hold
 * `candidate` (card removal / blocker effects): the count of call-range
 * combos that share at least one card with `candidate`.
 */
export function blockerScore(candidate: Card[], callRange: Card[][]): number {
  const candidateIds = new Set(candidate.map(cardId));
  let blocked = 0;
  for (const combo of callRange) {
    if (combo.some((c) => candidateIds.has(cardId(c)))) blocked++;
  }
  return blocked;
}

/**
 * Board texture tags. Definitions (kept intentionally simple and defensible,
 * not solver-grade):
 *
 *  - "paired": some rank appears 2+ times on the board.
 *  - "monotone": a single suit accounts for the whole flop (3 of 3 suited) or
 *    4+ cards on a turn/river board. Mutually exclusive with "two_tone".
 *  - "two_tone": not monotone, but a single suit appears 2+ times on a flop or
 *    3+ times on a turn/river board (two colors are live for a flush draw).
 *  - "rainbow": neither monotone nor two_tone (suits are spread thin).
 *  - "ace_high": the highest board rank is an Ace.
 *  - "connected": at least 3 distinct board ranks fall inside some 5-rank
 *    window (ace counted high only, i.e. windows from 6-high through
 *    Ace-high), the boards where straights are realistically live.
 */
export function boardTextureTags(board: Card[]): string[] {
  const tags: string[] = [];

  const rankCounts = new Map<Rank, number>();
  for (const c of board) rankCounts.set(c.rank, (rankCounts.get(c.rank) ?? 0) + 1);
  const paired = [...rankCounts.values()].some((n) => n >= 2);
  if (paired) tags.push("paired");

  const suitCounts = new Map<string, number>();
  for (const c of board) suitCounts.set(c.suit, (suitCounts.get(c.suit) ?? 0) + 1);
  const maxSuitCount = Math.max(0, ...suitCounts.values());
  // Flop (3 cards): monotone needs all 3 suited, two_tone needs 2 suited.
  // Turn/river (4-5 cards): monotone needs 4+ suited, two_tone needs 3+ suited.
  const monotoneThreshold = board.length <= 3 ? board.length : 4;
  const twoToneThreshold = board.length <= 3 ? 2 : 3;
  const monotone = maxSuitCount >= monotoneThreshold;
  const twoTone = !monotone && maxSuitCount >= twoToneThreshold;
  if (monotone) tags.push("monotone");
  else if (twoTone) tags.push("two_tone");
  else tags.push("rainbow");

  const topRank = Math.max(...board.map((c) => c.rank));
  if (topRank === 14) tags.push("ace_high");

  const distinctRanks = [...rankCounts.keys()];
  let connected = false;
  for (let high = 6; high <= 14; high++) {
    const low = high - 4;
    const inWindow = distinctRanks.filter((r) => r >= low && r <= high).length;
    if (inWindow >= 3) {
      connected = true;
      break;
    }
  }
  if (connected) tags.push("connected");

  return tags;
}

/**
 * Bucket hero's hand on this board into the coarse classes a player actually
 * reasons in at the table. First matching class wins (see order below), so a
 * top-pair hand that has since improved to two pair reports "two_pair_plus".
 */
export function heroHandClass(hero: Card[], board: Card[]): string {
  const made = evaluate([...hero, ...board]);
  if (made.category >= HandCategory.TWO_PAIR) return "two_pair_plus";

  const topBoard = Math.max(...board.map((c) => c.rank)) as Rank;
  const boardRankCounts = new Map<Rank, number>();
  for (const c of board) boardRankCounts.set(c.rank, (boardRankCounts.get(c.rank) ?? 0) + 1);
  const distinctBoardRanksDesc = [...boardRankCounts.keys()].sort((a, b) => b - a);
  const secondBoardRank: Rank | undefined = distinctBoardRanksDesc[1];

  const pocketPair = hero[0]!.rank === hero[1]!.rank;

  if (pocketPair) {
    if (hero[0]!.rank > topBoard) return "overpair";
    // A pocket pair matching any board rank would be trips or better, which
    // was already caught by the two_pair_plus check above. So a pocket pair
    // that survives to here is strictly an underpair.
    return "weak_pair";
  }

  const matched = hero.find((c) => boardRankCounts.has(c.rank));
  if (matched) {
    if (matched.rank === topBoard) {
      const kicker = hero.find((c) => c !== matched)!;
      return kicker.rank >= 10 ? "top_pair_good_kicker" : "top_pair_weak_kicker";
    }
    if (matched.rank === secondBoardRank) return "second_pair";
    return "weak_pair";
  }

  // No pair at all: check for a missed draw using hero's own cards.
  const suited = hero[0]!.suit === hero[1]!.suit;
  if (suited) {
    const suitTotal = [...hero, ...board].filter((c) => c.suit === hero[0]!.suit).length;
    if (suitTotal === 4) return "busted_draw";
  }
  const allRanks = new Set<Rank>([hero[0]!.rank, hero[1]!.rank, ...board.map((c) => c.rank)]);
  for (let high = 6; high <= 14; high++) {
    const low = high - 4;
    let count = 0;
    for (const r of allRanks) {
      if (r >= low && r <= high) count++;
    }
    if (count >= 4) return "busted_draw";
  }

  return "air";
}

export interface BetEv {
  foldWeight: number; // combos in range that fold (not in callRange)
  callWeight: number;
  foldFreq: number; // foldWeight / range total
  eqVsCall: RiverEquity | null; // null when callRange is empty
  evBet: number; // F*pot + (1-F)*(eqCall*(pot + 2*bet) - bet)
  evCheck: number; // eqTotal * pot (check back, realize showdown equity)
}

/**
 * Expected value of betting `bet` into `pot` versus checking back, given the
 * villain's full range and the subset of it that continues (`callRange`).
 * EV is measured from the decision point in the currency of pot/bet: money
 * already in the pot is not hero's, it's only "won" by taking it down or by
 * winning it back at showdown.
 */
export function betEv(
  hero: Card[],
  board: Card[],
  range: Card[][],
  callRange: Card[][],
  pot: number,
  bet: number,
): BetEv {
  const callKeys = new Set(callRange.map(comboKey));
  const foldWeight = range.filter((combo) => !callKeys.has(comboKey(combo))).length;
  const callWeight = range.length - foldWeight;
  const foldFreq = range.length === 0 ? 0 : foldWeight / range.length;

  const eqVsCall = callRange.length === 0 ? null : riverEquityVsRange(hero, board, callRange);
  const eqCall = eqVsCall ? eqVsCall.equity : 0;

  const F = foldWeight + callWeight === 0 ? 1 : foldWeight / (foldWeight + callWeight);
  const evBet = F * pot + (1 - F) * (eqCall * (pot + 2 * bet) - bet);

  const eqTotal = riverEquityVsRange(hero, board, range).equity;
  const evCheck = eqTotal * pot;

  return { foldWeight, callWeight, foldFreq, eqVsCall, evBet, evCheck };
}

/** Stable spot id like "AsKd|2h7c9sTdQh", for analytics/spot dedupe. */
export function spotId(hero: Card[], board: Card[]): string {
  return `${hero.map(cardCode).join("")}|${board.map(cardCode).join("")}`;
}
