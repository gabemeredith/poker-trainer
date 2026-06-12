/**
 * The four poker concepts the trainer drills. This module is pure metadata:
 * no logic, no I/O — just stable ids and human-readable names/blurbs the UI
 * can render and the rest of the coach core can key off of.
 */

export type ConceptId =
  | "pot-odds"
  | "equity-outs"
  | "decision"
  | "preflop"
  | "bluff-catch"
  | "bluffing"
  | "implied-odds"
  | "bet-sizing"
  | "range-reading";

export const CONCEPT_IDS: readonly ConceptId[] = [
  "pot-odds",
  "equity-outs",
  "decision",
  "preflop",
  "bluff-catch",
  "bluffing",
  "implied-odds",
  "bet-sizing",
  "range-reading",
];

export interface ConceptMeta {
  id: ConceptId;
  name: string;
  blurb: string;
}

export const CONCEPTS: Record<ConceptId, ConceptMeta> = {
  "pot-odds": {
    id: "pot-odds",
    name: "Pot Odds",
    blurb: "What equity do you need to call?",
  },
  "equity-outs": {
    id: "equity-outs",
    name: "Equity & Outs",
    blurb: "Count outs, estimate equity from hand + board",
  },
  decision: {
    id: "decision",
    name: "Call / Fold Decisions",
    blurb: "Combine pot odds and equity into a decision",
  },
  preflop: {
    id: "preflop",
    name: "Preflop Ranges",
    blurb: "Position-aware open/call/fold",
  },
  "bluff-catch": {
    id: "bluff-catch",
    name: "Bluff Catching",
    blurb: "Call or fold vs a bet when you can only beat bluffs",
  },
  bluffing: {
    id: "bluffing",
    name: "When to Bluff",
    blurb: "Is a bluff +EV given your fold equity?",
  },
  "implied-odds": {
    id: "implied-odds",
    name: "Implied Odds",
    blurb: "Call a draw when future bets justify a bad price",
  },
  "bet-sizing": {
    id: "bet-sizing",
    name: "Bet Sizing",
    blurb: "Pick the sizing that fits your hand and the board",
  },
  "range-reading": {
    id: "range-reading",
    name: "Range Reading",
    blurb: "Read villain's range from their action — see it on the grid",
  },
};
