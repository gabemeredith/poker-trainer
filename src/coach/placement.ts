/**
 * The placement quiz: a short, fixed set of multiple-choice questions spanning
 * the whole curriculum (rules → position → preflop → odds → equity → c-betting
 * → bluffing). The number correct calibrates where the player starts in the
 * course and their drill difficulty (see course.ts). Pure content + a tiny
 * scoring helper — no I/O.
 */

import { type Question, staticQuestion } from "./drill.js";

/** Ten curated probes, easy → hard, each tagged with the concept it tests. */
export const PLACEMENT_QUESTIONS: Question[] = [
  staticQuestion({
    concept: "decision",
    prompt: "Which hand is stronger?",
    choices: ["A flush", "A straight", "They are equal"],
    correctIndex: 0,
    explain: "A flush is rarer than a straight, so it ranks higher.",
  }),
  staticQuestion({
    concept: "preflop",
    prompt: "Postflop, which seat acts LAST on every street?",
    choices: ["The big blind", "The button", "Under the gun"],
    correctIndex: 1,
    explain: "The button acts last postflop — poker's core positional edge.",
  }),
  staticQuestion({
    concept: "preflop",
    prompt: "From which position should you open the WIDEST range of hands?",
    choices: ["Under the gun", "Middle position", "The button"],
    correctIndex: 2,
    explain:
      "The button has the fewest players left to act and position postflop, so it opens widest.",
  }),
  staticQuestion({
    concept: "preflop",
    prompt: "An opponent opens and you hold 7♦7♣ in the cutoff. The standard play is to:",
    choices: [
      "Fold — small pairs are unplayable",
      "Call to set-mine",
      "3-bet for value",
    ],
    correctIndex: 1,
    explain:
      "Medium pairs flat to set-mine: cheap to see a flop, big payoff when you flop a set.",
  }),
  staticQuestion({
    concept: "pot-odds",
    prompt: "The pot is 100 and villain bets 50. What equity do you need to call?",
    choices: ["About 25%", "About 33%", "About 50%"],
    correctIndex: 1,
    explain:
      "You call 50 to win a 200 pot total — but break-even uses call ÷ (pot after call) = 50 ÷ 150 ≈ 33%.",
  }),
  staticQuestion({
    concept: "equity-outs",
    prompt: "How many outs does a flush draw have on the flop?",
    choices: ["4", "8", "9"],
    correctIndex: 2,
    explain: "13 cards of the suit minus the 4 you can see = 9 outs.",
  }),
  staticQuestion({
    concept: "equity-outs",
    prompt: "You have an 8-out straight draw on the flop (two cards to come). Roughly your equity?",
    choices: ["~16%", "~32%", "~48%"],
    correctIndex: 1,
    explain: "Rule of 4: 8 outs × 4 ≈ 32% to get there by the river.",
  }),
  staticQuestion({
    concept: "bet-sizing",
    prompt: "On a dry K♠7♦2♣ flop as the preflop raiser, a good continuation-bet sizing is:",
    choices: [
      "A small bet (¼–⅓ pot), often",
      "A pot-sized bet, always",
      "Never bet a dry board",
    ],
    correctIndex: 0,
    explain:
      "Dry boards connect with little, so a small, frequent c-bet takes the pot down cheaply.",
  }),
  staticQuestion({
    concept: "bluffing",
    prompt: "You make a pot-sized bluff. Roughly how often must villain fold to break even?",
    choices: ["~25%", "~50%", "~75%"],
    correctIndex: 1,
    explain: "Risk 1 pot to win 1 pot → need folds over half the time (bet ÷ final pot = 50%).",
  }),
  staticQuestion({
    concept: "bluff-catch",
    prompt: "You decide whether to call a river bet with a bluff-catcher. The key question is:",
    choices: [
      "Is my hand strong in absolute terms?",
      "Does villain bluff often enough to justify the pot odds?",
      "Did I make my draw?",
    ],
    correctIndex: 1,
    explain:
      "A bluff-catcher beats only bluffs, so calling is right when villain's bluff frequency beats the price.",
  }),
];

/** Number of questions in the placement quiz. */
export const PLACEMENT_COUNT = PLACEMENT_QUESTIONS.length;

/**
 * Score a set of answers (chosen indices, in question order). Returns the count
 * correct. Extra/short answer arrays are tolerated — only paired entries score.
 */
export function scorePlacement(chosenIndices: readonly number[]): number {
  let correct = 0;
  for (let i = 0; i < PLACEMENT_QUESTIONS.length; i++) {
    const q = PLACEMENT_QUESTIONS[i]!;
    if (chosenIndices[i] === q.correctIndex) correct += 1;
  }
  return correct;
}
