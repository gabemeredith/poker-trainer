# poker-trainer

A fun, adaptive command-line coach for sharpening **No-Limit Hold'em** math and
game sense. It drills the things casual players leak money on — pot odds,
equity, outs, and preflop ranges — then tracks your weak spots and feeds you
more of what you miss.

> Status: **early build.** The foundation (card engine + tooling) is in place;
> drills and the adaptive coach are landing PR by PR.

## Why

You can know "I need 25% equity to call" and still misapply it at the table
under time pressure. This trainer turns the math into fast, repeatable reps with
instant feedback, so the right decision becomes automatic.

## Drills

- **Pot Odds** — how much equity do you need to call this bet?
- **Equity / Outs** — count your outs and estimate equity from hand + board.
- **Pot Odds + Equity decision** — combine them into a call/fold call.
- **Preflop ranges** — position-aware open/call/fold reps.
- **Bluff catching, bluffing, implied odds, bet sizing, range reading**: the
  postflop fundamentals, all range-based.
- **Hand Buckets**: snap-classify your river hand (value / bluff / showdown
  value / give up) on a 5-second clock. Labels are derived from exact equity
  math against villain's range, never hand-authored.
- **Who Calls?**: build villain's calling range yourself on the 13×13 grid,
  then bet or check. Graded on range accuracy *and* whether your action matches
  the range you built (reported separately, never averaged).
- **Blockers**: four air hands, pick the best bluff. Scored by how many
  calling combos your exact cards remove.

## Sessions & tracking

- **Timed session**: chains drills as (concept, minutes) blocks with a
  3-second countdown between them; also available headless via
  `poker-trainer --session "pot-odds:3,hand-buckets:5"`.
- **Attempts log**: every rep is persisted (concept, spot, timing, board
  texture and hand-class tags) to `~/.poker-trainer/attempts.jsonl`, powering a
  per-cell accuracy heatmap (hand class × board texture) and a
  focus-of-the-week pick in the stats view.

## Adaptive coach

The trainer records accuracy and speed per concept, then biases future questions
toward your weakest areas and gives you a session report card.

## Development

```bash
npm install      # install dev dependencies
npm test         # run the test suite (Vitest)
npm run dev      # run the CLI from source (tsx)
npm run build    # compile to dist/
```

Built with TypeScript. Player progress is stored locally and never committed.

## License

MIT
