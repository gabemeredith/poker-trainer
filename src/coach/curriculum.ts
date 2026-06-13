/**
 * The 40-lesson daily course: beginner → intermediate NLHE cash, one new
 * concept per calendar day, grouped into six blocks. Pure content + metadata,
 * no logic and no I/O.
 *
 * Each lesson is a short prose read plus 2–3 "checks" that test understanding.
 * A check is either:
 *   - a `drill` — generated live from the existing drill REGISTRY at the
 *     player's placement difficulty (so XP / per-concept stats / badges flow
 *     through the same path as practice), or
 *   - a `quiz` — a fixed comprehension multiple-choice, used for prose-led days
 *     where no drill maps cleanly.
 * Both kinds carry a `concept` so every answer credits a real concept.
 *
 * All prose is original. External resources (Wikipedia pot-odds, Upswing free
 * articles, PokerCoaching, Pokerology) informed only the topic taxonomy — no
 * text is copied.
 */

import type { ConceptId } from "./concepts.js";

export type LessonCheck =
  | { kind: "drill"; concept: ConceptId }
  | {
      kind: "quiz";
      concept: ConceptId;
      prompt: string;
      choices: string[];
      correctIndex: number;
      explain: string;
    };

export interface Lesson {
  day: number; // 1-based, sequential
  block: string; // human-readable block name
  title: string;
  body: string[]; // prose paragraphs
  takeaway: string; // one-line key point
  checks: LessonCheck[]; // 2–3 per lesson
}

const B1 = "Foundations & Position";
const B2 = "Preflop Ranges";
const B3 = "Odds & Equity";
const B4 = "Postflop & C-Betting";
const B5 = "Bluffing & Hand Reading";
const B6 = "Player Types & Mental Game";

export const LESSONS: Lesson[] = [
  // ───────────────────────── Block 1 — Foundations & Position ─────────────────────────
  {
    day: 1,
    block: B1,
    title: "Hand Rankings Refresher",
    body: [
      "Every decision starts from one question: who wins at showdown? In Hold'em you make the best five-card hand from your two hole cards and the five community cards. The ranking, strongest to weakest: straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, one pair, high card.",
      "Two traps catch new players. First, a flush beats a straight — there are fewer ways to make a flush, so it ranks higher. Second, when two players hold the same category, the kicker (the highest unpaired side card) breaks the tie: A-K and A-Q both pair the ace, but A-K wins on the king kicker.",
      "You don't compute this from scratch at the table — you recognize it instantly. That recognition is the foundation every later lesson builds on.",
    ],
    takeaway: "Flush beats straight; when categories tie, the kicker decides.",
    checks: [
      {
        kind: "quiz",
        concept: "decision",
        prompt:
          "You hold A♠ K♦. The board is K♣ 9♥ 4♠ 2♦ 7♣. Villain shows A♥ Q♠. Who wins?",
        choices: ["You win", "Villain wins", "Split pot"],
        correctIndex: 0,
        explain:
          "You both pair the king for top pair, so the second hole card plays as the kicker: your ace beats villain's queen. You win.",
      },
      {
        kind: "quiz",
        concept: "decision",
        prompt: "Which hand is stronger: a straight or a flush?",
        choices: ["Straight", "Flush", "They're equal"],
        correctIndex: 1,
        explain:
          "A flush is rarer than a straight, so it ranks higher. Any flush beats any straight (but a straight flush beats both).",
      },
    ],
  },
  {
    day: 2,
    block: B1,
    title: "Table & Betting Mechanics",
    body: [
      "A hand moves through four betting rounds: preflop (two hole cards), the flop (three community cards), the turn (a fourth), and the river (a fifth). On each round, action goes clockwise and you may fold, check/call, or bet/raise.",
      "Two forced bets, the small blind and big blind, seed the pot each hand and rotate around the table so everyone pays their share. Preflop, action starts to the left of the big blind; postflop, it starts with the first remaining player left of the button.",
      "The button — the dealer position — is the most powerful seat because it acts last on every postflop street. Almost everything in strategy traces back to who acts when.",
    ],
    takeaway: "Four streets, action clockwise, and the button always acts last postflop.",
    checks: [
      {
        kind: "quiz",
        concept: "preflop",
        prompt: "On the flop, turn, and river, which player acts last?",
        choices: [
          "The big blind",
          "The player on the button (or closest to it still in the hand)",
          "Whoever bet last",
        ],
        correctIndex: 1,
        explain:
          "Postflop, action moves clockwise starting left of the button, so the button acts last every street — the core positional advantage.",
      },
      {
        kind: "quiz",
        concept: "preflop",
        prompt: "What are the four betting rounds in Hold'em, in order?",
        choices: [
          "Flop, turn, river, showdown",
          "Preflop, flop, turn, river",
          "Ante, blind, bet, raise",
        ],
        correctIndex: 1,
        explain:
          "Preflop (hole cards), flop (3 cards), turn (4th card), river (5th card). Betting happens on each.",
      },
    ],
  },
  {
    day: 3,
    block: B1,
    title: "Why Position Matters",
    body: [
      "Acting last is a structural edge that never goes away. In position (IP), you see what your opponent does before you decide; out of position (OOP), you act blind and they get to react to you.",
      "That information compounds. In position you can check back to control the pot, bet for thinner value, bluff with a better read, and realize more of your hand's equity because you're rarely forced into an awkward guess. OOP, the same hands are worth less because you'll get outplayed more often.",
      "Practically: play more hands when you'll have position, fewer when you won't. \"Position\" is the single most profitable adjustment a casual player can make.",
    ],
    takeaway: "Play more hands in position; the same hand is worth more when you act last.",
    checks: [
      {
        kind: "quiz",
        concept: "preflop",
        prompt: "Why is the same starting hand worth more in position than out of position?",
        choices: [
          "You're dealt better cards on the button",
          "You act with more information and can control the pot",
          "The blinds are smaller in position",
        ],
        correctIndex: 1,
        explain:
          "Position lets you see opponents' actions first, control pot size, bluff and value bet more precisely, and realize more equity.",
      },
      { kind: "drill", concept: "preflop" },
    ],
  },
  {
    day: 4,
    block: B1,
    title: "The Six Seats",
    body: [
      "At a 6-max table the seats, in order of when they act preflop, are: under the gun (UTG), middle position (sometimes called MP or HJ — the hijack), the cutoff (CO), the button (BTN), the small blind (SB), and the big blind (BB).",
      "The later you act, the wider you can play, because fewer players remain to wake up with a big hand behind you. UTG opens tight; the cutoff and button open much wider; the blinds are tricky because they're cheap to enter but doomed to act first postflop.",
      "Memorize the order. Every opening-range chart you'll learn is organized by exactly these positions.",
    ],
    takeaway: "Earlier seats open tighter, later seats wider — UTG → BTN loosens as you go.",
    checks: [
      {
        kind: "quiz",
        concept: "preflop",
        prompt: "From which seat should you open the WIDEST range of hands?",
        choices: ["Under the gun (UTG)", "The cutoff", "The button"],
        correctIndex: 2,
        explain:
          "The button acts last postflop and has the fewest players left to act preflop, so it profitably opens the widest range.",
      },
      { kind: "drill", concept: "preflop" },
    ],
  },
  {
    day: 5,
    block: B1,
    title: "The TAG Default Style",
    body: [
      "If you remember one style, make it TAG: tight-aggressive. Tight means you enter pots with a disciplined range of strong-ish hands rather than limping in with anything. Aggressive means when you do play, you tend to bet and raise rather than call.",
      "Why it wins: tight selection keeps you out of marginal spots where you bleed chips, and aggression gives you two ways to win every pot — your opponent folds, or you have the best hand. Passive players only win the second way.",
      "TAG is the baseline. Later you'll learn to deviate against specific opponent types, but \"fold more junk, bet more often when you play\" is the highest-EV habit a casual player can build.",
    ],
    takeaway: "Tight-aggressive: enter with strong ranges, then bet and raise rather than call.",
    checks: [
      {
        kind: "quiz",
        concept: "decision",
        prompt: "What's the core advantage of being aggressive (betting/raising) versus passive (calling)?",
        choices: [
          "It builds bigger pots regardless of your hand",
          "You can win by making opponents fold OR by having the best hand",
          "It hides how many chips you have",
        ],
        correctIndex: 1,
        explain:
          "Aggression gives two ways to win the pot — fold equity plus showdown equity. Calling only wins at showdown.",
      },
      {
        kind: "quiz",
        concept: "preflop",
        prompt: "What does the 'tight' in tight-aggressive refer to?",
        choices: [
          "Playing a disciplined, selective range of starting hands",
          "Betting small to save chips",
          "Only playing when you have a read",
        ],
        correctIndex: 0,
        explain:
          "Tight = selective hand entry. You fold marginal hands preflop so the hands you play are stronger on average.",
      },
    ],
  },
  {
    day: 6,
    block: B1,
    title: "Stack Depth & the Big-Blind Mindset",
    body: [
      "Measure everything in big blinds (BB), not dollars. A $200 stack at $1/$2 is 100bb — a 'deep' stack where postflop play and implied odds matter. The same dollars at $5/$10 is 20bb, a 'short' stack where you're mostly shoving or folding preflop.",
      "Stack depth changes correct strategy. Deep, speculative hands like suited connectors and small pairs go up in value because the payoff when you hit is large relative to the cost to see a flop. Short, those same hands lose value and high-card strength (big pairs, big aces) dominates.",
      "Thinking in big blinds also keeps your bet sizing and pot odds intuitive: a 'half-pot bet' or 'a pot of 12bb' means the same thing at every stake.",
    ],
    takeaway: "Count chips in big blinds; deep stacks reward speculative hands, short stacks reward high cards.",
    checks: [
      {
        kind: "quiz",
        concept: "implied-odds",
        prompt: "You have 150bb. Which hand type GAINS the most value at this deep stack depth?",
        choices: [
          "Suited connectors and small pairs",
          "Offsuit high cards like K-9o",
          "It makes no difference",
        ],
        correctIndex: 0,
        explain:
          "Deep stacks reward hands that can win huge pots when they hit (sets, straights, flushes) because implied odds are large relative to the cost to see a flop.",
      },
      {
        kind: "quiz",
        concept: "decision",
        prompt: "Why measure your stack in big blinds rather than dollars?",
        choices: [
          "Casinos require it",
          "It makes pot odds and bet sizing comparable across any stake",
          "Big blinds are worth more than dollars",
        ],
        correctIndex: 1,
        explain:
          "Big blinds normalize everything — a 20bb stack or a half-pot bet means the same strategically whether you play $1/$2 or $25/$50.",
      },
    ],
  },

  // ───────────────────────── Block 2 — Preflop Ranges ─────────────────────────
  {
    day: 7,
    block: B2,
    title: "Reading the 13×13 Grid",
    body: [
      "The preflop hand grid is poker's universal map. Both axes run A→2. The diagonal is the 13 pocket pairs (AA down to 22). Cells above the diagonal are suited hands (AKs, AQs…); cells below are offsuit (AKo, AQo…). It's the same layout every solver and training site uses.",
      "There are 169 distinct starting hands but 1,326 actual two-card combinations: each pair is 6 combos, each suited hand 4, each offsuit hand 12. That's why 'percent of hands' on a range chart weights offsuit hands more heavily than suited ones.",
      "When you study an opening range, picture it as a shape on this grid — a block in the top-left corner (the strong hands) that grows as position gets later.",
    ],
    takeaway: "Grid: pairs on the diagonal, suited above, offsuit below — strong hands cluster top-left.",
    checks: [
      {
        kind: "quiz",
        concept: "range-reading",
        prompt: "On the standard grid (A→2 both axes), where do SUITED hands like AKs appear?",
        choices: [
          "Below the diagonal",
          "Above the diagonal",
          "On the diagonal",
        ],
        correctIndex: 1,
        explain:
          "The diagonal is pocket pairs; suited hands sit above it, offsuit hands below it.",
      },
      {
        kind: "quiz",
        concept: "range-reading",
        prompt: "How many combinations does a single offsuit hand like AKo represent?",
        choices: ["4 combos", "6 combos", "12 combos"],
        correctIndex: 2,
        explain:
          "Offsuit = 12 combos, suited = 4, a pocket pair = 6. That weighting is why offsuit hands take up more of a range's 'percent of hands'.",
      },
    ],
  },
  {
    day: 8,
    block: B2,
    title: "Starting-Hand Tiers",
    body: [
      "Group starting hands into tiers so you can decide fast. Premium: AA–QQ, AK. Strong: JJ–99, AQ, AJs, KQs. Speculative: small/medium pairs, suited connectors (T9s, 87s), suited aces. Marginal: weak offsuit aces, offsuit broadways like KJo, KTo. Trash: everything else.",
      "Premiums want to build big pots from any position. Strong hands open or call widely but can fold to heavy aggression. Speculative hands want cheap flops with deep stacks and position. Marginal hands are position-dependent. Trash folds.",
      "These tiers aren't a rulebook — they're a starting frame. As you study position-specific ranges you'll see which tiers each seat can afford to open.",
    ],
    takeaway: "Sort hands into premium / strong / speculative / marginal / trash to decide fast.",
    checks: [
      {
        kind: "quiz",
        concept: "preflop",
        prompt: "Which of these is a 'speculative' hand that wants a cheap flop in position?",
        choices: ["A-Ko", "8-7 suited", "K-2 offsuit"],
        correctIndex: 1,
        explain:
          "87s is a classic speculative hand: it makes straights and flushes for big implied-odds payoffs but needs a cheap flop and position. AKo is premium-ish; K2o is trash.",
      },
      { kind: "drill", concept: "preflop" },
    ],
  },
  {
    day: 9,
    block: B2,
    title: "Opening Ranges by Position",
    body: [
      "When the action folds to you, raising first in (RFI) is the default — limping in is almost always weaker. Your RFI range widens steadily as position improves: roughly 15% of hands from UTG, ~20% from middle, ~27% from the cutoff, and ~45% from the button.",
      "The logic is the count of players left to act. From UTG, eight (or five at 6-max) opponents can wake up with a big hand, so you need a strong range. On the button only the two blinds remain, so you can attack with a much wider set and use your position postflop.",
      "Today's drill is the heart of preflop: given a hand and a seat, decide whether it's a profitable open.",
    ],
    takeaway: "Raise first in, and widen your opening range steadily from UTG to the button.",
    checks: [
      { kind: "drill", concept: "preflop" },
      { kind: "drill", concept: "preflop" },
    ],
  },
  {
    day: 10,
    block: B2,
    title: "Suitedness, Connectedness & Removal",
    body: [
      "Three properties push a hand up the rankings. Suitedness adds flush potential and a few points of equity — KQs is meaningfully better than KQo. Connectedness adds straight potential: 87 makes more straights than 84. Both matter most for hands that need help to win.",
      "Removal (a.k.a. blockers) is subtler: holding a card removes combinations from your opponent's range. Holding an ace makes it less likely they have AA or AK. This barely matters preflop for value, but it's a key tiebreaker when choosing which hands to bluff with later.",
      "Put together: prefer suited and connected versions of marginal hands, and start noticing which cards you 'block' — it's the seed of advanced hand reading.",
    ],
    takeaway: "Suited + connected raises a hand's ceiling; the cards you hold block villain's combos.",
    checks: [
      {
        kind: "quiz",
        concept: "preflop",
        prompt: "Why is K♥Q♥ a clearly better hand than K♠Q♦?",
        choices: [
          "It blocks more aces",
          "Being suited adds flush potential and extra equity",
          "Hearts beat spades",
        ],
        correctIndex: 1,
        explain:
          "Suitedness adds flush draws and a few points of all-in equity. Suits have no rank — KQs just has more ways to make a strong hand than KQo.",
      },
      {
        kind: "quiz",
        concept: "range-reading",
        prompt: "You hold A♠5♠. How does holding the ace affect villain's likely range?",
        choices: [
          "It makes AA and AK slightly less likely for them",
          "It has no effect on their range",
          "It makes them more likely to have aces",
        ],
        correctIndex: 0,
        explain:
          "Your ace removes (blocks) combinations of AA and AK from villain's range — useful information when deciding to bluff or fold later.",
      },
    ],
  },
  {
    day: 11,
    block: B2,
    title: "Facing a Raise: Call, 3-Bet, or Fold",
    body: [
      "When someone opens before you, you have three options, not two. Folding is correct most of the time with most hands. Calling (flatting) is for hands that play well postflop and want to see a flop — pocket pairs hoping to set-mine, suited broadways in position. 3-betting (re-raising) is for your strongest hands and select bluffs.",
      "Two factors drive the choice: your hand's strength and your position relative to the raiser. In position you can flat more; out of position you should tighten and lean toward 3-bet-or-fold to avoid playing guessing games on later streets.",
      "Beware the 'cold call' trap — flatting raises with dominated hands like A-9o or K-Jo out of position is a classic money leak.",
    ],
    takeaway: "Vs a raise: fold most, flat hands that flop well in position, 3-bet your best.",
    checks: [
      { kind: "drill", concept: "preflop" },
      {
        kind: "quiz",
        concept: "preflop",
        prompt: "An opponent opens UTG and you're in the cutoff with 7♦7♣. What's the standard play?",
        choices: [
          "Fold — pairs are too weak",
          "Call to set-mine, hoping to flop a set",
          "3-bet for value",
        ],
        correctIndex: 1,
        explain:
          "Medium pocket pairs flat to set-mine: cheap to see a flop, huge payoff when you flop a set. 3-betting 77 for value vs a tight UTG range is too thin.",
      },
    ],
  },
  {
    day: 12,
    block: B2,
    title: "3-Betting for Value",
    body: [
      "A value 3-bet is a re-raise made because you expect to be called by worse and want to build the pot. The core value 3-bet hands are the premiums: QQ+, AK, often JJ and AQs depending on who opened and from where.",
      "Sizing matters. In position, 3-bet to about 3× the open; out of position, go bigger (3.5–4×) because you want to charge their wider flatting range and avoid bloated multiway pots. A too-small 3-bet invites everyone to come along and erases your edge.",
      "Value 3-betting accomplishes two things at once: it isolates you against one (likely weaker) range and it gets money in while you're ahead.",
    ],
    takeaway: "3-bet your premiums for value; size up out of position to charge their flats.",
    checks: [
      {
        kind: "quiz",
        concept: "preflop",
        prompt: "Which hand is a standard VALUE 3-bet against a button open?",
        choices: ["Q♣Q♠", "9♦8♦", "J♥7♥"],
        correctIndex: 0,
        explain:
          "QQ is a premium that wants to build a big pot heads-up against a wide button range. 98s and J7s are flat/fold or bluff-3bet candidates, not value 3-bets.",
      },
      { kind: "drill", concept: "range-reading" },
    ],
  },
  {
    day: 13,
    block: B2,
    title: "3-Bet Bluffs & Blockers",
    body: [
      "A balanced 3-betting range isn't all value — you add bluffs so opponents can't simply fold everything but the nuts to you. The best 3-bet bluffs share two traits: they have good blockers, and they retain playability if called.",
      "Suited aces (A5s–A2s) are the textbook example. The ace blocks AA and AK, reducing the chance villain has a hand strong enough to continue, and the suited wheel cards can still flop flushes, straights, and pairs. Hands like KJo make worse bluffs — no blockers to speak of and they're often dominated when called.",
      "You don't need to bluff-3bet a lot as a casual player, but understanding why A5s is a better re-raise bluff than KJo is exactly the blocker logic that powers good bluffing everywhere.",
    ],
    takeaway: "Bluff-3bet hands with blockers and playability — suited wheel aces, not random offsuit cards.",
    checks: [
      {
        kind: "quiz",
        concept: "bluffing",
        prompt: "Why is A♠4♠ a better 3-bet bluff than K♣J♦?",
        choices: [
          "It's higher in rank",
          "The ace blocks AA/AK and it can still make flushes and straights when called",
          "It's never dominated",
        ],
        correctIndex: 1,
        explain:
          "A4s blocks villain's strongest continuing hands (AA, AK) and keeps suited/wheel playability. KJo blocks little and is frequently dominated when called.",
      },
      { kind: "drill", concept: "range-reading" },
    ],
  },

  // ───────────────────────── Block 3 — Odds & Equity ─────────────────────────
  {
    day: 14,
    block: B3,
    title: "Pot Odds, Fast",
    body: [
      "Pot odds answer one question: what share of the pot are you paying to call, and therefore how often do you need to win to break even? If the pot is 100 and you must call 50, you're putting in 50 to win 150 total — you need to win 50/150 = 33% of the time.",
      "The shortcut: required equity = call / (pot after your call). A pot-sized bet needs 33%, a half-pot bet needs 25%, a quarter-pot bet needs 20%. Commit those three to memory and you'll have the threshold before most players finish reaching for chips.",
      "Pot odds are half of every call/fold decision. The other half — your actual equity — comes next. Today: drill the math until it's reflexive.",
    ],
    takeaway: "Required equity = call ÷ (pot after calling). Pot bet 33%, half 25%, quarter 20%.",
    checks: [
      { kind: "drill", concept: "pot-odds" },
      { kind: "drill", concept: "pot-odds" },
    ],
  },
  {
    day: 15,
    block: B3,
    title: "Counting Outs",
    body: [
      "An 'out' is a card that improves you to the likely best hand. Count them concretely: a flush draw has 9 outs (13 cards of the suit minus the 4 you can see). An open-ended straight draw has 8 (four on each end). A gutshot has 4. A pair hoping to make trips has 2.",
      "Be honest about which outs are 'clean.' If completing your flush also pairs the board (giving someone a full house), some of your outs are tainted. Overcounting outs is the most common way players talk themselves into bad calls.",
      "Outs are the raw material; the next lesson turns them into an equity percentage. Today, practice counting them accurately from a real hand and board.",
    ],
    takeaway: "Flush draw 9 outs, open-ender 8, gutshot 4 — and discount outs that could make villain better.",
    checks: [
      { kind: "drill", concept: "equity-outs" },
      {
        kind: "quiz",
        concept: "equity-outs",
        prompt: "You hold 9♥8♥ on a board of 7♥6♣2♥. How many outs do you have if any heart OR any straight card wins?",
        choices: [
          "9 (flush only)",
          "8 (straight only)",
          "15 (9 hearts + 6 non-heart straight cards: T,5)",
        ],
        correctIndex: 2,
        explain:
          "Flush: 9 hearts. Straight: you need a T or 5 — 4 tens + 4 fives = 8, but the T♥ and 5♥ are already counted as hearts, so add 6 non-heart straight cards. 9 + 6 = 15 outs (a monster combo draw).",
      },
    ],
  },
  {
    day: 16,
    block: B3,
    title: "The Rule of 2 and 4",
    body: [
      "Outs become equity with a shortcut. With one card to come (turn-to-river), multiply your outs by 2 to estimate your chance of hitting. With two cards to come (flop-to-river), multiply by 4. A flush draw (9 outs) is about 18% on the turn or 36% from the flop.",
      "The ×4 version slightly overstates big draws — for 9+ outs, subtract a couple of points (a 9-out draw is really ~35%, not 36%). Close enough for the table. The ×2 version is accurate for a single street.",
      "Now you can race the clock: count outs, multiply, and compare against the pot-odds threshold you memorized yesterday. That comparison is the whole game.",
    ],
    takeaway: "×2 outs for one card, ×4 for two; trim a couple points off big multi-out draws.",
    checks: [
      {
        kind: "quiz",
        concept: "equity-outs",
        prompt: "You have an open-ended straight draw (8 outs) on the flop, with two cards to come. Roughly what's your equity?",
        choices: ["~16%", "~32%", "~50%"],
        correctIndex: 1,
        explain:
          "Rule of 4: 8 outs × 4 ≈ 32% to complete by the river. (On the turn alone it'd be 8 × 2 ≈ 16%.)",
      },
      { kind: "drill", concept: "equity-outs" },
    ],
  },
  {
    day: 17,
    block: B3,
    title: "Equity vs. Price: The Call/Fold Engine",
    body: [
      "Now combine the two halves. Step one: figure the price (pot odds) — the equity you need to call. Step two: estimate your equity (outs × 2 or 4). If your equity beats the required number, calling is profitable; if not, fold.",
      "Example: villain bets half pot, so you need 25%. You have a flush draw with one card to come — 9 outs × 2 ≈ 18%. 18% < 25%, so on raw pot odds it's a fold. (Implied odds, coming up, can rescue some of these — but only some.)",
      "This is the single most important repeatable skill in poker math. Drill it until the comparison happens automatically, before emotion gets a vote.",
    ],
    takeaway: "Compare your equity to the price: equity ≥ required → call, else fold.",
    checks: [
      { kind: "drill", concept: "decision" },
      { kind: "drill", concept: "decision" },
    ],
  },
  {
    day: 18,
    block: B3,
    title: "Implied Odds",
    body: [
      "Pot odds only count the chips in the pot right now. Implied odds add the chips you expect to win on later streets when you hit. They're why a draw that's a slight fold on immediate odds can be a clear call: the future payoff tips the math.",
      "Implied odds are largest when three things line up: stacks are deep (there's money left to win), your draw is well-hidden (a set or a straight that doesn't look scary), and your opponent is the type to pay you off. They shrink to nothing when stacks are short or your draw is obvious.",
      "The discipline is honesty: only count implied odds you'll realistically collect. 'They'll surely stack off' is the story losing players tell to justify chasing.",
    ],
    takeaway: "Implied odds = future winnings when you hit; biggest when deep, hidden, and facing a payer.",
    checks: [
      { kind: "drill", concept: "implied-odds" },
      {
        kind: "quiz",
        concept: "implied-odds",
        prompt: "When are implied odds the LARGEST?",
        choices: [
          "Short stacks and an obvious draw",
          "Deep stacks, a well-disguised draw, and an opponent who pays off",
          "When you're certain to fold the river",
        ],
        correctIndex: 1,
        explain:
          "Implied odds depend on money left to win (deep stacks), getting paid (hidden draw), and a willing payer. Remove any of those and they collapse.",
      },
    ],
  },
  {
    day: 19,
    block: B3,
    title: "Reverse Implied Odds",
    body: [
      "The dangerous cousin of implied odds: reverse implied odds are the money you'll lose on future streets when you make your hand but it's still second-best. They turn 'good-looking' hands into traps.",
      "Classic culprits: weak top pairs with bad kickers, the low end of a straight (the 'sucker' end), and small flushes. When you hit, you feel committed — and you pay off the bigger hand. The hand looked like it had implied odds; really it had reverse implied odds.",
      "The fix is hand selection and restraint: prefer draws to the nuts or near-nuts, and be willing to fold a made hand when the action screams you're beat. Winning players save money on their second-best hands as much as they make it on their best.",
    ],
    takeaway: "Reverse implied odds = future losses with a made-but-second-best hand; favor nut draws.",
    checks: [
      {
        kind: "quiz",
        concept: "implied-odds",
        prompt: "Which hand most suffers from REVERSE implied odds when it 'hits'?",
        choices: [
          "The nut flush draw",
          "The low end of a straight (e.g. holding 5-6 on a 7-8-9 board)",
          "A set of aces",
        ],
        correctIndex: 1,
        explain:
          "The 'sucker' low end of a straight is dominated by the higher straight — you make your hand, feel committed, and pay off a bigger one. Nut draws and sets have positive implied odds.",
      },
      {
        kind: "quiz",
        concept: "decision",
        prompt: "Why prefer drawing to the NUTS over a weaker version of the same draw?",
        choices: [
          "Nut draws complete more often",
          "You avoid making a second-best hand that costs you on later streets",
          "The pot odds are different",
        ],
        correctIndex: 1,
        explain:
          "A nut draw, when it hits, is rarely beaten — so you collect implied odds instead of paying reverse implied odds to a bigger made hand.",
      },
    ],
  },
  {
    day: 20,
    block: B3,
    title: "Fold Equity & Semi-Bluffing",
    body: [
      "Up to now you've only counted equity from improving your hand. Fold equity is the extra value you gain from the chance your opponent folds to your bet. It's why betting a draw (a semi-bluff) is often better than checking it.",
      "A semi-bluff wins two ways: opponents fold now, or they call and you still have outs to make the best hand. Bet a flush draw and you might take the pot immediately; if called, you still hit your flush a third of the time. That combination is far more profitable than passively calling.",
      "The math: a bet only needs your fold equity plus your hand equity to clear the bar. Aggression with a draw stacks both — the engine behind most profitable bluffs you'll ever make.",
    ],
    takeaway: "Semi-bluffing a draw wins twice: they fold now, or you still hit later.",
    checks: [
      { kind: "drill", concept: "bluffing" },
      {
        kind: "quiz",
        concept: "bluffing",
        prompt: "Why is betting a flush draw (semi-bluffing) often better than checking and calling with it?",
        choices: [
          "It looks scarier",
          "You can win immediately when they fold AND still hit your flush when called",
          "Checking is against the rules with a draw",
        ],
        correctIndex: 1,
        explain:
          "Semi-bluffing adds fold equity on top of your draw's equity — two ways to win the pot instead of one.",
      },
    ],
  },

  // ───────────────────────── Block 4 — Postflop & C-Betting ─────────────────────────
  {
    day: 21,
    block: B4,
    title: "The Continuation Bet",
    body: [
      "When you raise preflop and the action checks to you on the flop, betting again is a continuation bet (c-bet). It works because you usually still represent the strongest range — you raised, so big hands are credibly yours — and most flops miss most hands.",
      "A c-bet wins the pot outright a large share of the time, and when called you still often have the best hand or a draw to it. It's the most common postflop bet in the game, and not c-betting enough is a major leak for passive players.",
      "But c-betting isn't automatic. Whether you should fire depends on the board and on who holds the range advantage — exactly the next two lessons.",
    ],
    takeaway: "As the preflop raiser you usually keep firing the flop — most hands miss most boards.",
    checks: [
      {
        kind: "quiz",
        concept: "bluffing",
        prompt: "Why does a continuation bet succeed so often?",
        choices: [
          "It's a forced bet",
          "You credibly represent strength and most flops miss most hands, so opponents fold a lot",
          "It guarantees the best hand",
        ],
        correctIndex: 1,
        explain:
          "As the preflop raiser you keep the range advantage, and since most hands whiff most flops, opponents fold often enough to make c-betting profitable.",
      },
      {
        kind: "quiz",
        concept: "decision",
        prompt: "You raised preflop and it checks to you on the flop. What's a c-bet?",
        choices: [
          "Checking back to control the pot",
          "Betting again to continue the aggression you showed preflop",
          "Folding to a check-raise",
        ],
        correctIndex: 1,
        explain:
          "A continuation bet 'continues' your preflop aggression on the flop, applying pressure with both value hands and bluffs.",
      },
    ],
  },
  {
    day: 22,
    block: B4,
    title: "Board Texture",
    body: [
      "Boards are either dry or wet, and it changes everything. A dry board (K-7-2 rainbow) has few draws and connects with few hands — great to c-bet because villain rarely has anything to continue with. A wet board (J-T-9 two-tone) is full of straights, draws, and pairs that want to fight back.",
      "On dry boards you can bet small and often; your opponent simply can't continue enough to stop you. On wet, coordinated boards you bet bigger with your strong hands and bluff more selectively, because more of villain's range connects and will call or raise.",
      "Reading texture at a glance — 'how many hands does this flop help?' — is the skill that separates auto-c-betting from c-betting well.",
    ],
    takeaway: "Dry boards favor small frequent bets; wet boards demand bigger, more selective ones.",
    checks: [
      {
        kind: "quiz",
        concept: "bet-sizing",
        prompt: "Which flop is BEST for a small, high-frequency continuation bet?",
        choices: [
          "J♥ T♥ 9♣ (very wet)",
          "K♠ 7♦ 2♣ (dry, rainbow)",
          "8♦ 7♦ 6♠ (connected)",
        ],
        correctIndex: 1,
        explain:
          "K-7-2 rainbow connects with almost nothing in villain's range, so a small c-bet takes it down very often. Wet, connected boards hit more hands and demand caution.",
      },
      {
        kind: "quiz",
        concept: "decision",
        prompt: "On a wet, coordinated board, how should you adjust your bluffing frequency?",
        choices: [
          "Bluff more — everyone is scared",
          "Bluff more selectively, because more of villain's range connects and continues",
          "Never bet at all",
        ],
        correctIndex: 1,
        explain:
          "Wet boards smash more of villain's range, so they fold less. Bluff more selectively and size up your value bets.",
      },
    ],
  },
  {
    day: 23,
    block: B4,
    title: "Range Advantage: Who Should Bet?",
    body: [
      "Before betting, ask: whose range is stronger on this board? The player with more of the very best hands has the range advantage and earns the right to bet aggressively. On an A-K-5 flop the preflop raiser has the range advantage — they hold far more AA, AK, AQ than the caller does.",
      "Flip the board to 6-5-4 and the picture changes. The preflop caller's range (which has more small pairs and connectors) catches up, so the raiser's automatic c-bet gets much weaker. Betting into a range that has you beat is how aggression backfires.",
      "Range advantage is why the same hand is a bet on one board and a check on another. You're not betting your two cards — you're betting your whole range against theirs.",
    ],
    takeaway: "Bet aggressively when your range holds more nut hands than theirs on this board.",
    checks: [
      {
        kind: "quiz",
        concept: "range-reading",
        prompt: "You raised preflop and got one caller. On which flop do YOU (the raiser) most clearly have the range advantage?",
        choices: ["A♠ K♦ 5♣", "6♥ 5♥ 4♣", "9♣ 8♣ 7♦"],
        correctIndex: 0,
        explain:
          "A-K-5 favors the preflop raiser, who holds far more AA/AK/AQ/AK-type hands. Low connected boards shift the advantage toward the caller's pairs and connectors.",
      },
      { kind: "drill", concept: "range-reading" },
    ],
  },
  {
    day: 24,
    block: B4,
    title: "C-Bet Sizing by Texture",
    body: [
      "Sizing should match the board, not your mood. On dry, static boards (K-7-2) a small c-bet of a quarter to a third of the pot does the job — villain can't continue often, so you risk little to win the pot frequently and deny equity cheaply.",
      "On wet, dynamic boards (J-T-9, two-tone) bet bigger, two-thirds to full pot, with your value hands and chosen bluffs. The larger size charges draws their proper price and builds the pot while you're ahead. Splitting your sizing by texture is one of the fastest postflop upgrades available.",
      "Today's drill: pick the sizing that fits the hand and the board, the exact skill that turns 'I bet something' into 'I bet the right amount.'",
    ],
    takeaway: "Small on dry boards, big on wet ones — let the texture pick the size.",
    checks: [
      { kind: "drill", concept: "bet-sizing" },
      { kind: "drill", concept: "bet-sizing" },
    ],
  },
  {
    day: 25,
    block: B4,
    title: "Barreling the Turn",
    body: [
      "Winning a pot often takes more than one bet. A second barrel is a turn bet following your flop c-bet. The best barreling cards improve your range or scare villain's: an overcard to the flop, or a card that completes draws you'd credibly have.",
      "Pick your bluffs with a plan. Barreling a turn that brings a flush or straight you could hold pressures villain's marginal made hands, and the equity you pick up (new draws) means you're rarely drawing dead even when called. Firing a brick that helps nothing, against a sticky opponent, just lights money on fire.",
      "Think one street ahead: a good flop bluff often has a built-in turn plan. 'What turns can I keep betting?' is a question pros answer before they bet the flop.",
    ],
    takeaway: "Barrel turns that improve your range or scare theirs — bluff with a turn plan, not on tilt.",
    checks: [
      {
        kind: "quiz",
        concept: "bluffing",
        prompt: "You c-bet the flop with a flush draw and miss the turn, but the turn brings an overcard that smashes your perceived range. What's often best?",
        choices: [
          "Give up — you missed",
          "Fire a second barrel: the scare card pressures villain and you still have flush outs",
          "Check-call and hope",
        ],
        correctIndex: 1,
        explain:
          "A turn that improves your perceived range plus your live flush outs makes a second barrel a strong semi-bluff — fold equity now, draw equity if called.",
      },
      {
        kind: "quiz",
        concept: "bluffing",
        prompt: "Which turn card is the WORST to barrel as a bluff?",
        choices: [
          "An overcard that hits your range",
          "A card completing a draw you'd credibly hold",
          "A blank that helps nothing, against a calling-station opponent",
        ],
        correctIndex: 2,
        explain:
          "Bluffing a brick that improves neither your equity nor your story, into someone who won't fold, is pure spew. Barrel cards that pressure or improve.",
      },
    ],
  },
  {
    day: 26,
    block: B4,
    title: "Delayed C-Bets & Pot Control",
    body: [
      "You don't have to bet every flop. Checking back the flop with a medium-strength hand — say second pair — controls the pot and lets you make a delayed c-bet on the turn if checked to again. This keeps the pot small with a hand that wants to see a cheap showdown.",
      "Pot control is the deliberate choice to keep a pot small because your hand is good-but-not-great: strong enough to win at showdown, too weak to want a huge pot. Checking back caps your risk and induces bluffs from hands you beat.",
      "The mindset shift: betting isn't always right. Knowing when to check back is what keeps medium hands from turning into expensive bluff-catchers.",
    ],
    takeaway: "Check back medium hands to control the pot; a delayed c-bet keeps the bluff option alive.",
    checks: [
      {
        kind: "quiz",
        concept: "decision",
        prompt: "You have second pair on the flop in position. Why might checking back be better than c-betting?",
        choices: [
          "It controls the pot with a medium hand and can induce bluffs you beat",
          "Checking is always correct in position",
          "You're not allowed to bet second pair",
        ],
        correctIndex: 0,
        explain:
          "Second pair wants a small pot. Checking back controls the pot, realizes equity cheaply, and lets weaker hands bluff into you — plus you can still delay-c-bet the turn.",
      },
      {
        kind: "quiz",
        concept: "decision",
        prompt: "What is a 'delayed c-bet'?",
        choices: [
          "A flop bet made after a long think",
          "Checking the flop, then betting the turn when checked to again",
          "A bet that's smaller than usual",
        ],
        correctIndex: 1,
        explain:
          "A delayed c-bet skips the flop and fires the turn — useful for pot control and for picking up pots when the flop check-back looked weak.",
      },
    ],
  },
  {
    day: 27,
    block: B4,
    title: "Facing C-Bets",
    body: [
      "On the receiving end, don't fold too much. If you fold more often than the bet's price requires, a thinking opponent can profitably c-bet any two cards. Defend with your pairs, your draws, and hands with backdoor equity or overcards — not just made hands.",
      "Two tools beyond calling: the raise (with strong hands and chosen semi-bluffs, to punish wide c-betting) and the float (calling in position with a weak hand, planning to take the pot away on a later street when they give up). Both exploit the fact that c-bettors often have nothing.",
      "Calibrate to the size. Against a tiny c-bet you need to continue with a very wide range; against a big bet you can fold more. The price always sets the defense.",
    ],
    takeaway: "Don't over-fold to c-bets — defend with draws and floats, and raise to punish wide betting.",
    checks: [
      { kind: "drill", concept: "bluff-catch" },
      {
        kind: "quiz",
        concept: "decision",
        prompt: "Against a SMALL continuation bet (say a third of the pot), how should your defending range adjust?",
        choices: [
          "Fold more — small bets mean strength",
          "Continue with a WIDER range, since you're getting a great price",
          "Always raise",
        ],
        correctIndex: 1,
        explain:
          "A small bet lays you a great price, so you defend wider — folding too much lets a small c-bet print with any two cards.",
      },
    ],
  },
  {
    day: 28,
    block: B4,
    title: "Value Betting",
    body: [
      "Most of your profit comes from value bets: betting a hand you expect to be called by something worse. The discipline question is always 'what worse hands call?' If the answer is 'enough of them,' bet. If only better hands call, checking is right.",
      "Casual players leak value two ways: they check strong hands out of fear (missing bets weaker hands would have paid), and they bet so big that only better hands continue. Good value betting picks a size that the worse hands in villain's range can still call.",
      "Especially on the river, where there are no more cards, the entire question collapses to 'value or give up?' Getting thin value — betting top pair for a size a worse pair will call — is where steady winnings come from.",
    ],
    takeaway: "Value bet when worse hands call; pick a size those worse hands can still pay.",
    checks: [
      { kind: "drill", concept: "bet-sizing" },
      {
        kind: "quiz",
        concept: "decision",
        prompt: "The test for whether to value bet is:",
        choices: [
          "Do I have a strong-looking hand?",
          "Will worse hands call my bet?",
          "Is the board scary?",
        ],
        correctIndex: 1,
        explain:
          "Value betting is defined by getting called by worse. If enough worse hands call, bet (and size so they can); if only better hands continue, check.",
      },
    ],
  },

  // ───────────────────────── Block 5 — Bluffing & Hand Reading ─────────────────────────
  {
    day: 29,
    block: B5,
    title: "Bluffing Fundamentals",
    body: [
      "A bluff is profitable when it makes your opponent fold often enough to cover the times it fails. The break-even fold frequency equals your bet divided by the final pot: risk a pot-sized bet and you need folds more than half the time; risk a half-pot bet and you need them about a third of the time.",
      "Smaller bluffs need fewer folds to work — but they also fold out fewer hands. The art is matching your size to how often this specific opponent and board will actually let go.",
      "Bluffing isn't recklessness; it's arithmetic plus a read. Today's drill asks the core question: given the fold equity, is this bluff +EV?",
    ],
    takeaway: "A bluff needs folds = bet ÷ final pot; smaller bluffs need fewer folds to profit.",
    checks: [
      { kind: "drill", concept: "bluffing" },
      {
        kind: "quiz",
        concept: "bluffing",
        prompt: "You make a pot-sized bluff. Roughly how often must villain fold for it to break even?",
        choices: ["About 25%", "About 50%", "About 75%"],
        correctIndex: 1,
        explain:
          "Risking 1 pot to win 1 pot: you need folds over half the time (bet ÷ final pot = 1 ÷ 2 = 50%). Smaller bets need fewer folds.",
      },
    ],
  },
  {
    day: 30,
    block: B5,
    title: "Picking Bluff Candidates",
    body: [
      "Not all missed hands are equal bluffs. The best bluffing hands are the ones with the least showdown value but the most equity when called — your draws. Bluffing a flush draw or open-ender is a semi-bluff: you'd rather they fold, but you have a backup.",
      "Conversely, don't bluff with hands that have showdown value you're throwing away. A bottom pair can sometimes win by checking; turn it into a bluff and you fold out everything you beat while only getting called by what beats you.",
      "The hierarchy: bluff your no-showdown draws first, give up with your weak made hands that can still win a checkdown, and bet your strong hands for value. Choosing the right bluffs is most of bluffing.",
    ],
    takeaway: "Bluff your no-showdown draws; don't bluff away weak made hands that can win a checkdown.",
    checks: [
      {
        kind: "quiz",
        concept: "bluffing",
        prompt: "Which is the BEST hand to turn into a bluff on the turn?",
        choices: [
          "Bottom pair with no draw",
          "A missed flush draw with no showdown value",
          "Middle pair",
        ],
        correctIndex: 1,
        explain:
          "A busted/live draw has the least showdown value, so bluffing loses nothing by checking — and the draw gives backup equity. Bottom and middle pair can sometimes win unbet.",
      },
      {
        kind: "quiz",
        concept: "decision",
        prompt: "Why is it a mistake to bluff with a weak made hand like bottom pair?",
        choices: [
          "Bottom pair is too strong to bluff",
          "You fold out hands you beat and only get called by hands that beat you",
          "It's against the rules",
        ],
        correctIndex: 1,
        explain:
          "Bluffing bottom pair turns a hand with some showdown value into a pure bluff — worse hands fold, better hands call. Check it and let it win sometimes instead.",
      },
    ],
  },
  {
    day: 31,
    block: B5,
    title: "Bluff-to-Value Ratios",
    body: [
      "When you bet the river, your range should hold both value hands and bluffs in a balance that makes opponents indifferent to calling. Bigger bets allow more bluffs: at a pot-sized river bet the balanced mix is roughly two value hands to one bluff; at a half-pot bet it's closer to three to one.",
      "The intuition: a bigger bet risks more, so it 'earns' more bluffs to stay balanced; it also lays the caller worse odds, so they catch fewer of your bluffs. Against tougher opponents this balance protects you. Against weak opponents who never fold, you simply bluff less and value bet more.",
      "You won't count combos at the table, but internalizing 'bigger bet → more bluffs allowed, value-heavy overall' keeps your river bets from becoming all bluffs or all value — both of which good players punish.",
    ],
    takeaway: "Bigger river bets justify more bluffs; the mix stays value-heavy (≈2:1 at pot).",
    checks: [
      {
        kind: "quiz",
        concept: "bluffing",
        prompt: "On the river you bet POT. Roughly what value-to-bluff ratio keeps you balanced?",
        choices: ["1 value : 1 bluff", "2 value : 1 bluff", "5 value : 1 bluff"],
        correctIndex: 1,
        explain:
          "A pot-sized river bet supports about 2 value combos to 1 bluff. Smaller bets are more value-heavy (a half-pot bet ≈ 3:1).",
      },
      {
        kind: "quiz",
        concept: "decision",
        prompt: "Against an opponent who NEVER folds the river, how should you adjust your betting range?",
        choices: [
          "Bluff more to push them off",
          "Bluff far less and value bet much more (even thinly)",
          "Stop betting entirely",
        ],
        correctIndex: 1,
        explain:
          "Balance is for thinking opponents. Against a calling station, drop the bluffs and bet your value thinner — let them pay you off.",
      },
    ],
  },
  {
    day: 32,
    block: B5,
    title: "Blockers in Decisions",
    body: [
      "A blocker is a card you hold that removes combinations from your opponent's range. They sharpen both bluffs and calls. The best bluffs hold cards that block villain's calling hands; the best bluff-catches hold cards that block villain's value hands.",
      "Example: on a board where the nut hand is the ace-high flush, holding the A of that suit means villain can't have the nuts — a great card to bluff with (you block their strongest calls) and a reason to fold if you were thinking of calling (you block the bluffs you beat).",
      "Blockers are a tiebreaker, not a trump card — they tilt close decisions, they don't override a clear value bet or fold. But in the marginal spots that decide your win rate, the right blocker is the difference between a profitable bluff and a coin flip.",
    ],
    takeaway: "Bluff with cards that block villain's calls; bluff-catch holding cards that block their value.",
    checks: [
      {
        kind: "quiz",
        concept: "bluffing",
        prompt: "The nuts on the river is the A-high flush. Which card makes the BEST bluffing hand?",
        choices: [
          "Holding the A of the flush suit (blocking the nut flush)",
          "Holding two off-suit blanks",
          "Holding a low card of the flush suit",
        ],
        correctIndex: 0,
        explain:
          "Holding the nut-flush ace means villain can't have the nuts, so your bluff folds out fewer slam-dunk calls — the ideal blocker to bluff with.",
      },
      { kind: "drill", concept: "range-reading" },
    ],
  },
  {
    day: 33,
    block: B5,
    title: "Bluff-Catching",
    body: [
      "A bluff-catcher is a hand that beats only your opponent's bluffs and loses to all their value. Calling is correct exactly when the pot odds you're getting are better than the chance they're value betting — i.e., when they bluff often enough.",
      "So the decision isn't about your hand's absolute strength; it's about your opponent and the line. Did the story make sense as value? Does this player bluff too much or too little? Do your cards block their value combos? You're not asking 'is my hand good?' but 'is their range bluff-heavy enough at this price?'",
      "This is where hand reading pays off directly. Today's drill puts you in spots where you can only beat a bluff — call or fold.",
    ],
    takeaway: "Call a bluff-catcher when villain bluffs more often than the pot odds require — not on hand strength.",
    checks: [
      { kind: "drill", concept: "bluff-catch" },
      { kind: "drill", concept: "bluff-catch" },
    ],
  },
  {
    day: 34,
    block: B5,
    title: "Putting Opponents on a Range",
    body: [
      "Stop trying to guess the one hand your opponent has — think in ranges. From their preflop action you start with a set of hands, then prune it street by street as they bet, check, or call. By the river you're left with a narrowed range, and you decide against all of it, not a single guess.",
      "Each action is evidence. A player who raised the cutoff, c-bet a dry flop, and barreled a scare turn has a range weighted toward strong hands and the bluffs that fit that story. The hands that don't fit — a hand that would've checked the flop — drop out.",
      "Ranges keep you honest: they stop you from talking yourself into 'he must have exactly the nuts' or 'he's definitely bluffing.' You weigh the whole distribution.",
    ],
    takeaway: "Assign a range, then narrow it action by action — decide against the range, not one guess.",
    checks: [
      { kind: "drill", concept: "range-reading" },
      {
        kind: "quiz",
        concept: "range-reading",
        prompt: "What does 'putting an opponent on a range' mean?",
        choices: [
          "Guessing their exact two cards",
          "Assigning the full set of hands they'd play this way, then narrowing it as they act",
          "Assuming they always have the nuts",
        ],
        correctIndex: 1,
        explain:
          "Range thinking tracks all hands consistent with their actions and prunes street by street — far more accurate than guessing a single holding.",
      },
    ],
  },
  {
    day: 35,
    block: B5,
    title: "Range Reading in Action",
    body: [
      "Now combine everything. Watch the betting story across all four streets and ask whether it's consistent with value, with bluffs, or with both. The most reliable reads come from actions that are hard to fake: big multi-street aggression usually means a polarized range (nutted hands plus bluffs), while passive lines usually mean medium strength.",
      "Use board texture and blockers together. On a board where few draws got there, a big river bet is more often value; on a board where everything bricked, a sudden large bet is more often a bluff trying to represent the missed draws. Your own cards then tell you which combos remain.",
      "This is the synthesis skill of the whole course: see the range, see the board, see your blockers, and act against the distribution. Today's drill puts it all on one screen.",
    ],
    takeaway: "Read the whole story: polarized aggression vs. medium passivity, filtered by board and blockers.",
    checks: [
      { kind: "drill", concept: "range-reading" },
      { kind: "drill", concept: "bluff-catch" },
    ],
  },

  // ───────────────────────── Block 6 — Player Types & Mental Game ─────────────────────────
  {
    day: 36,
    block: B6,
    title: "Player Profiling & Exploits",
    body: [
      "Players cluster into types, and each type has a counter. The two axes are tight/loose (how many hands they play) and passive/aggressive (whether they bet or call). That gives four archetypes: the nit (tight-passive), the calling station (loose-passive), the TAG (tight-aggressive), and the maniac (loose-aggressive).",
      "Exploits follow directly. Against a calling station, stop bluffing and value bet relentlessly — they pay off. Against a nit, steal their blinds and fold when they finally raise — their aggression means it. Against a maniac, tighten up and let them bet your strong hands for you.",
      "You don't need a database — two or three hands usually reveal a type. Adjusting to the player in front of you beats any fixed 'correct' play.",
    ],
    takeaway: "Classify on tight/loose × passive/aggressive, then attack the weakness of that type.",
    checks: [
      {
        kind: "quiz",
        concept: "decision",
        prompt: "How do you best exploit a 'calling station' (loose-passive) who rarely folds?",
        choices: [
          "Bluff them relentlessly",
          "Stop bluffing and value bet thinly and often",
          "Play exactly as you would versus anyone",
        ],
        correctIndex: 1,
        explain:
          "Stations don't fold, so bluffs burn money. Punish them by value betting widely and letting them pay off your made hands.",
      },
      {
        kind: "quiz",
        concept: "decision",
        prompt: "A 'nit' (tight-passive) finally puts in a big raise. What does that usually mean?",
        choices: [
          "They're bluffing",
          "They have a genuinely strong hand — believe them and fold marginal holdings",
          "Nothing — keep applying pressure",
        ],
        correctIndex: 1,
        explain:
          "A nit's aggression is rare and honest. Give them credit, fold your marginal hands, and instead attack the blinds they fold too often.",
      },
    ],
  },
  {
    day: 37,
    block: B6,
    title: "Common Leaks & Fixes",
    body: [
      "Most casual losses come from a short list of repeatable leaks. Limping in instead of raising (surrenders the initiative). Calling too much preflop, especially out of position (the cold-call trap). Paying off rivers with one pair (ignoring that big bets are rarely bluffs). Chasing draws without the odds. Going on tilt after a beat.",
      "Each has a one-line fix: raise or fold, don't limp; tighten your calling range out of position; fold more top pairs to large river bets; check your pot odds before chasing; and take a break when you feel tilt rising.",
      "Plugging leaks beats learning fancy plays. The money you stop losing counts exactly the same as the money you start winning — and it's easier to find.",
    ],
    takeaway: "Fix the cheap leaks first: don't limp, don't over-call OOP, don't pay off big rivers light.",
    checks: [
      {
        kind: "quiz",
        concept: "decision",
        prompt: "Which is the single biggest preflop leak for casual players?",
        choices: [
          "Raising too large",
          "Limping in and cold-calling too many hands, especially out of position",
          "Folding pocket aces",
        ],
        correctIndex: 1,
        explain:
          "Passive, loose preflop play — limping and cold-calling, particularly OOP — bleeds chips in marginal spots. Raise-or-fold discipline plugs it.",
      },
      {
        kind: "quiz",
        concept: "decision",
        prompt: "Villain makes a big river bet on a board where draws bricked, and you hold one pair. The usual fix is:",
        choices: [
          "Always call — you have a pair",
          "Lean toward folding — large river bets are rarely bluffs",
          "Raise to find out",
        ],
        correctIndex: 1,
        explain:
          "Paying off big rivers with bluff-catchers is a classic leak. Big bets skew to value; fold your one-pair hands more often unless you have a real read.",
      },
    ],
  },
  {
    day: 38,
    block: B6,
    title: "Understanding Variance",
    body: [
      "Poker is a game of edges realized over a huge sample. In the short run, good decisions lose and bad decisions win — that's variance, the swing between your results and your true expectation. A winning player can lose for weeks; a bad player can win for a night.",
      "This matters psychologically: if you judge your play by today's result, you'll 'fix' things that weren't broken and keep things that were. Judge decisions, not outcomes. A correct all-in that loses was still correct.",
      "Variance also sets the stakes for the next lesson: because downswings are guaranteed, you need a bankroll large enough to survive them without going broke or playing scared.",
    ],
    takeaway: "Results swing wildly short-term; judge your decisions, not the outcome of any one hand.",
    checks: [
      {
        kind: "quiz",
        concept: "decision",
        prompt: "You get all-in as a 70% favorite and lose. Was it a mistake?",
        choices: [
          "Yes — you lost, so it was wrong",
          "No — getting money in as a favorite is correct; the loss is variance",
          "Only if you had a read",
        ],
        correctIndex: 1,
        explain:
          "Judge decisions, not results. Getting it in 70/30 is a clear win long-term; losing one such flip is normal variance, not an error.",
      },
      {
        kind: "quiz",
        concept: "decision",
        prompt: "What's the danger of judging your play by short-term results?",
        choices: [
          "There is none — results are all that matter",
          "You'll 'fix' good decisions that lost and keep bad ones that won",
          "It makes you fold too much",
        ],
        correctIndex: 1,
        explain:
          "Outcome-based thinking rewards the wrong lessons. Over small samples, good plays lose and bad plays win — evaluate the decision quality instead.",
      },
    ],
  },
  {
    day: 39,
    block: B6,
    title: "Bankroll Management",
    body: [
      "A bankroll is money set aside only for poker, sized to outlast variance. A common cash-game guideline is at least 20–30 buy-ins for the stake you play; more if you swing big or play higher variance. With 30 buy-ins, a normal downswing dents you but never busts you.",
      "The point isn't just survival — it's freedom from fear. When a single buy-in is a small fraction of your roll, you can make the correct aggressive play without your stomach overriding your math. Underrolled players fold winning hands and pass up profitable spots because the money feels too big.",
      "Move up when your roll comfortably covers the next stake, and move down without ego when it shrinks. Protecting the bankroll is protecting your ability to keep playing your A-game.",
    ],
    takeaway: "Keep 20–30+ buy-ins for your stake so variance can't bust you or scare your decisions.",
    checks: [
      {
        kind: "quiz",
        concept: "decision",
        prompt: "A common cash-game bankroll guideline is to keep at least:",
        choices: [
          "2–3 buy-ins for your stake",
          "20–30 buy-ins for your stake",
          "200 buy-ins for your stake",
        ],
        correctIndex: 1,
        explain:
          "20–30 buy-ins lets you absorb normal downswings without going broke — and lets you play fearlessly because no one pot is too big.",
      },
      {
        kind: "quiz",
        concept: "decision",
        prompt: "Why does proper bankroll management improve your DECISIONS, not just your survival?",
        choices: [
          "It doesn't — it's only about not going broke",
          "When no single buy-in scares you, you make correct aggressive plays instead of fear-folding",
          "It lets you play more tables",
        ],
        correctIndex: 1,
        explain:
          "Being properly rolled removes money fear, so you can execute the +EV aggressive plays an underrolled player ducks.",
      },
    ],
  },
  {
    day: 40,
    block: B6,
    title: "Tilt & the Long Game",
    body: [
      "Tilt is letting emotion — usually after a bad beat or a big loss — push you into bets and calls you know are wrong. It's the great equalizer: it can erase weeks of edge in one session because your opponents don't have to outplay you, they just have to wait for you to outplay yourself.",
      "Manage it mechanically. Notice the physical signs (racing heart, the urge to 'get it back'), and have a rule: a fixed stop-loss, a mandatory break, a few breaths between hands. The best players aren't immune to tilt; they just have habits that catch it early.",
      "Poker rewards the patient. Your edge is small per hand and only compounds over thousands of them — which means your real job is to keep showing up, keep making good decisions, and keep emotion from spending what your skill earns. That's the long game, and it's where you've been heading the whole course.",
    ],
    takeaway: "Tilt spends what skill earns — catch it early with stop-losses and breaks, and play the long game.",
    checks: [
      {
        kind: "quiz",
        concept: "decision",
        prompt: "What is the most reliable way to handle tilt?",
        choices: [
          "Play through it until you win the money back",
          "Have mechanical rules — a stop-loss, mandatory breaks — that catch it early",
          "Move up in stakes to recover faster",
        ],
        correctIndex: 1,
        explain:
          "Willpower fails under emotion; pre-committed rules don't. A stop-loss and scheduled breaks stop tilt before it spends your edge.",
      },
      {
        kind: "quiz",
        concept: "decision",
        prompt: "Why is patience essential in poker?",
        choices: [
          "Hands take a long time to deal",
          "Your edge is small per hand and only compounds over a large sample",
          "Opponents respect patient players",
        ],
        correctIndex: 1,
        explain:
          "A skill edge is tiny per hand and only adds up across thousands of them. Staying patient and avoiding tilt is what lets that edge actually materialize.",
      },
    ],
  },
];

export const LESSON_COUNT = LESSONS.length;

/** Lesson for a given 1-based day, or undefined if out of range. */
export function lessonForDay(day: number): Lesson | undefined {
  return LESSONS[day - 1];
}
