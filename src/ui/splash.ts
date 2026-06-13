/**
 * The splash / help screen: a big ASCII banner plus a guided tour of what the
 * trainer does. Rendered on launch, re-shown from the "How it works" menu item,
 * and printed by `--help`. Pure string builder (no prompting / no I/O).
 */
import pc from "picocolors";

import { CONCEPTS } from "../coach/concepts.js";

const PAD = "  ";

/** Block-letter "POKER" (figlet-style), drawn with full blocks. */
const POKER_BLOCK = [
  "██████   ██████  ██   ██ ███████ ██████ ",
  "██   ██ ██    ██ ██  ██  ██      ██   ██",
  "██████  ██    ██ █████   █████   ██████ ",
  "██      ██    ██ ██  ██  ██      ██   ██",
  "██       ██████  ██   ██ ███████ ██   ██",
];

/**
 * Two playing cards (A♠ and K♥) as ASCII art, side by side. Hearts are red.
 * Each card's interior is 9 columns wide.
 */
function cardArt(): string[] {
  const red = (s: string) => pc.red(s);
  const dim = (s: string) => pc.dim(s);
  const b = (s: string) => dim(s); // box borders, dimmed
  return [
    `${b("┌─────────┐")} ${b("┌─────────┐")}`,
    `${b("│")} ${pc.bold("A")}       ${b("│")} ${b("│")} ${red(pc.bold("K"))}       ${b("│")}`,
    `${b("│")}         ${b("│")} ${b("│")}         ${b("│")}`,
    `${b("│")}    ${pc.bold("♠")}    ${b("│")} ${b("│")}    ${red("♥")}    ${b("│")}`,
    `${b("│")}         ${b("│")} ${b("│")}         ${b("│")}`,
    `${b("│")}       ${pc.bold("A")} ${b("│")} ${b("│")}       ${red(pc.bold("K"))} ${b("│")}`,
    `${b("└─────────┘")} ${b("└─────────┘")}`,
  ];
}

function rule(label?: string): string {
  const line = "─".repeat(54);
  if (!label) return pc.dim(line);
  const tag = ` ${label} `;
  const left = pc.dim("──");
  const right = pc.dim("─".repeat(Math.max(0, 54 - 2 - tag.length)));
  return `${left}${pc.bold(pc.cyan(tag))}${right}`;
}

export interface SplashStatus {
  level: number;
  xp: number;
  streak: number;
  isNewPlayer: boolean;
}

/**
 * The full splash. Pass the player's status to personalize the greeting; omit
 * it for a generic banner (e.g. `--help`).
 */
export function renderSplash(status?: SplashStatus): string {
  const lines: string[] = [];
  const push = (s = "") => lines.push(s);

  push();
  for (const c of cardArt()) push(PAD + c);
  push();
  for (const row of POKER_BLOCK) push(PAD + pc.cyan(row));
  push(
    PAD +
      pc.dim("· · ·  ") +
      pc.bold(pc.magenta("T R A I N E R")) +
      pc.dim("  · · ·"),
  );
  push(PAD + pc.dim("sharpen your No-Limit Hold'em math — fast, adaptive, fun"));
  push();

  if (status) {
    const greeting = status.isNewPlayer
      ? pc.green("Welcome! Let's find your leaks.")
      : pc.green(
          `Welcome back — Level ${status.level} · ${status.xp} XP · ${status.streak}-day streak`,
        );
    push(PAD + greeting);
    push();
  }

  push(rule("WHAT IT IS"));
  push(
    PAD +
      "A coach for the math casual players leak money on. It drills you,",
  );
  push(PAD + "tracks your weak spots, and feeds you more of what you miss.");
  push();

  push(rule("THE DRILLS"));
  push(`${PAD}${pc.bold("♠")}  ${pc.bold("Pot Odds")}       ${pc.dim(CONCEPTS["pot-odds"].blurb)}`);
  push(`${PAD}${pc.red("♥")}  ${pc.bold("Equity & Outs")}  ${pc.dim(CONCEPTS["equity-outs"].blurb)}`);
  push(`${PAD}${pc.red("♦")}  ${pc.bold("Call / Fold")}    ${pc.dim(CONCEPTS["decision"].blurb)}`);
  push(`${PAD}${pc.bold("♣")}  ${pc.bold("Preflop RFI")}    ${pc.dim(CONCEPTS["preflop"].blurb)}`);
  push();

  push(rule("THE ADAPTIVE COACH"));
  push(PAD + "Every answer is timed and scored per concept. Your weakest");
  push(PAD + "areas surface more often, and questions get harder as you");
  push(PAD + "improve — so practice always meets you at your edge.");
  push();

  push(rule("PROGRESS"));
  push(`${PAD}${pc.yellow("XP & Levels")}   earn XP for correct answers, bonus for speed`);
  push(`${PAD}${pc.yellow("Streaks")}       keep a daily streak alive; best run is tracked`);
  push(`${PAD}${pc.yellow("Report card")}   accuracy, speed, weak spot, and XP each session`);
  push();

  push(rule("THE MENU"));
  push(`${PAD}${pc.cyan("Daily lesson")}    learn one new concept a day, beginner → intermediate 📚`);
  push(`${PAD}${pc.cyan("Quick session")}   adaptive mix across all concepts ${pc.dim("(recommended)")}`);
  push(`${PAD}${pc.cyan("Practice")}        drill a single concept`);
  push(`${PAD}${pc.cyan("View stats")}      your numbers so far`);
  push(`${PAD}${pc.cyan("How it works")}    show this screen again`);
  push(`${PAD}${pc.cyan("Reset / Quit")}    wipe progress or exit`);
  push();

  push(rule("PRO TIP"));
  push(PAD + pc.italic("Speed is the point. The math has to be automatic at the"));
  push(PAD + pc.italic("table — aim to answer in a couple seconds, not twenty."));
  push();
  push(rule());
  push();

  return lines.join("\n");
}
