/**
 * A simple on-screen countdown, used to give a timed drill segment a visible
 * "get ready" beat before it starts. Prints the label once, then ticks the
 * remaining whole seconds down to 1 on a single line, one second apart. The
 * sleep function is injectable (default is real setTimeout) so tests can
 * drive it without waiting on a real clock; the write function is likewise
 * injectable (default is process.stdout.write) so tests can capture output.
 */

export function countdown(
  seconds: number,
  label: string,
  sleep: (ms: number) => Promise<void> = (ms) =>
    new Promise((resolve) => setTimeout(resolve, ms)),
  write: (chunk: string) => void = (chunk) => {
    process.stdout.write(chunk);
  },
): Promise<void> {
  return runCountdown(seconds, label, sleep, write);
}

async function runCountdown(
  seconds: number,
  label: string,
  sleep: (ms: number) => Promise<void>,
  write: (chunk: string) => void,
): Promise<void> {
  write(`${label}\n`);
  for (let n = seconds; n >= 1; n--) {
    write(`${n}.. `);
    await sleep(1000);
  }
  write("\n");
}
