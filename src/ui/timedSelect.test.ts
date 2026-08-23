import { describe, expect, it } from "vitest";

import { countdown } from "./countdown.js";
import { keyToIndex, shouldUseTimedPath } from "./timedSelect.js";

// countdown.ts has no dedicated test file in this agent's pinned file list
// (session.ts, session.test.ts, countdown.ts, timedSelect.ts,
// timedSelect.test.ts), so its tests live here alongside timedSelect's, the
// other src/ui module this agent owns.
describe("countdown", () => {
  it("prints the label once, then each tick, one sleep call per tick", async () => {
    const writes: string[] = [];
    const sleepCalls: number[] = [];
    const fakeSleep = (ms: number): Promise<void> => {
      sleepCalls.push(ms);
      return Promise.resolve();
    };
    const fakeWrite = (chunk: string): void => {
      writes.push(chunk);
    };

    await countdown(3, "Get ready", fakeSleep, fakeWrite);

    expect(sleepCalls).toEqual([1000, 1000, 1000]);
    expect(writes).toEqual(["Get ready\n", "3.. ", "2.. ", "1.. ", "\n"]);
  });

  it("supports a single-second countdown", async () => {
    const writes: string[] = [];
    const sleepCalls: number[] = [];
    await countdown(
      1,
      "Go",
      (ms) => {
        sleepCalls.push(ms);
        return Promise.resolve();
      },
      (chunk) => writes.push(chunk),
    );

    expect(sleepCalls).toEqual([1000]);
    expect(writes).toEqual(["Go\n", "1.. ", "\n"]);
  });

  it("does not sleep at all for a zero-second countdown", async () => {
    const sleepCalls: number[] = [];
    const writes: string[] = [];
    await countdown(
      0,
      "Instant",
      (ms) => {
        sleepCalls.push(ms);
        return Promise.resolve();
      },
      (chunk) => writes.push(chunk),
    );

    expect(sleepCalls).toEqual([]);
    expect(writes).toEqual(["Instant\n", "\n"]);
  });
});

describe("keyToIndex", () => {
  it("maps '1'..'9' to indices 0..8 when within the option count", () => {
    expect(keyToIndex("1", 9)).toBe(0);
    expect(keyToIndex("5", 9)).toBe(4);
    expect(keyToIndex("9", 9)).toBe(8);
  });

  it("returns null for a digit beyond the option count", () => {
    expect(keyToIndex("4", 3)).toBeNull();
    expect(keyToIndex("9", 1)).toBeNull();
  });

  it("returns null for '0' and non-digit keys", () => {
    expect(keyToIndex("0", 9)).toBeNull();
    expect(keyToIndex("a", 9)).toBeNull();
    expect(keyToIndex("\r", 9)).toBeNull();
    expect(keyToIndex("", 9)).toBeNull();
    expect(keyToIndex("12", 9)).toBeNull();
  });

  it("respects optionCount of exactly the key's digit", () => {
    expect(keyToIndex("3", 3)).toBe(2);
    expect(keyToIndex("3", 2)).toBeNull();
  });
});

describe("shouldUseTimedPath", () => {
  it("is true only when both a timeout is set and stdin is a TTY", () => {
    expect(shouldUseTimedPath(5000, true)).toBe(true);
    expect(shouldUseTimedPath(5000, false)).toBe(false);
    expect(shouldUseTimedPath(undefined, true)).toBe(false);
    expect(shouldUseTimedPath(undefined, false)).toBe(false);
  });

  it("treats timeoutMs of 0 as set (0 !== undefined)", () => {
    expect(shouldUseTimedPath(0, true)).toBe(true);
  });
});
