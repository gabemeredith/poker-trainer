/**
 * A multiple-choice prompt that can auto-expire under a visible countdown.
 * Timed session drills want reps under real time pressure (like the clock a
 * player actually has at the table); everywhere else, and any run without a
 * real TTY (piped input, CI, --demo), falls back to the normal @clack/prompts
 * select so the trainer stays usable outside an interactive terminal.
 */

import { isCancel, select } from "@clack/prompts";

/**
 * Map a raw single-character keypress to a 0-based option index: "1".."9" ->
 * 0..8. Anything else, or a digit beyond the option count, is null.
 */
export function keyToIndex(key: string, optionCount: number): number | null {
  if (key.length !== 1) return null;
  const digit = key.charCodeAt(0) - "0".charCodeAt(0);
  if (digit < 1 || digit > 9) return null;
  const index = digit - 1;
  if (index >= optionCount) return null;
  return index;
}

/**
 * Whether to use the raw-mode timed input path instead of the @clack
 * fallback. Both a timeout and a real TTY are required: without a TTY there
 * is no raw mode to enter, and without a timeout there is nothing to time.
 */
export function shouldUseTimedPath(
  timeoutMs: number | undefined,
  isTTY: boolean,
): boolean {
  return timeoutMs !== undefined && isTTY;
}

/**
 * Ask the player to pick one of `options`. With a timeout and a TTY, shows a
 * ticking countdown and reads raw number-key presses, auto-submitting (null)
 * when time runs out. Otherwise falls back to @clack/prompts' select, which
 * resolves null on cancel.
 */
export async function timedSelect(
  message: string,
  options: readonly { label: string }[],
  timeoutMs?: number,
): Promise<number | null> {
  if (!shouldUseTimedPath(timeoutMs, Boolean(process.stdin.isTTY))) {
    const choice = await select({
      message,
      options: options.map((o, i) => ({ value: i, label: o.label })),
    });
    if (isCancel(choice)) return null;
    return choice as number;
  }
  return runTimedPrompt(message, options, timeoutMs!);
}

/**
 * The raw-mode, real-terminal path. This is deliberately thin (it cannot be
 * unit tested end to end, since it drives real stdin raw mode); the testable
 * logic, keyToIndex and shouldUseTimedPath, is factored out above.
 */
function runTimedPrompt(
  message: string,
  options: readonly { label: string }[],
  timeoutMs: number,
): Promise<number | null> {
  return new Promise((resolve) => {
    let settled = false;
    let interval: ReturnType<typeof setInterval>;

    const finish = (result: number | null) => {
      if (settled) return;
      settled = true;
      clearInterval(interval);
      process.stdin.removeListener("data", onData);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write("\n");
      resolve(result);
    };

    console.log(message);
    options.forEach((o, i) => {
      console.log(`  [${i + 1}] ${o.label}`);
    });

    const deadline = Date.now() + timeoutMs;
    const redraw = (): void => {
      const remainingMs = Math.max(0, deadline - Date.now());
      process.stdout.write(`\r  ${(remainingMs / 1000).toFixed(1)}s remaining   `);
    };

    const onData = (data: Buffer): void => {
      if (data[0] === 0x03) {
        // Ctrl-C
        finish(null);
        return;
      }
      const index = keyToIndex(data.toString("utf8"), options.length);
      if (index !== null) finish(index);
    };

    redraw();
    interval = setInterval(() => {
      if (Date.now() >= deadline) {
        finish(null);
        return;
      }
      redraw();
    }, 100);

    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.on("data", onData);
  });
}
