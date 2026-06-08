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

## Planned drills

- **Pot Odds** — how much equity do you need to call this bet?
- **Equity / Outs** — count your outs and estimate equity from hand + board.
- **Pot Odds + Equity decision** — combine them into a call/fold call.
- **Preflop ranges** — position-aware open/call/fold reps.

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
