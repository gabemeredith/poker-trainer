import { describe, expect, it } from "vitest";

import {
  DEFAULT_SESSION,
  describeSession,
  parseSessionSpec,
} from "./session.js";

describe("DEFAULT_SESSION", () => {
  it("is pot-odds 2, decision 2, hand-buckets 3, blockers 3, 10 minutes total", () => {
    expect(DEFAULT_SESSION).toEqual([
      { concept: "pot-odds", minutes: 2 },
      { concept: "decision", minutes: 2 },
      { concept: "hand-buckets", minutes: 3 },
      { concept: "blockers", minutes: 3 },
    ]);
    const total = DEFAULT_SESSION.reduce((sum, s) => sum + s.minutes, 0);
    expect(total).toBe(10);
  });
});

describe("parseSessionSpec", () => {
  it("parses a valid multi-segment spec", () => {
    expect(parseSessionSpec("pot-odds:3,hand-buckets:5")).toEqual([
      { concept: "pot-odds", minutes: 3 },
      { concept: "hand-buckets", minutes: 5 },
    ]);
  });

  it("parses a single segment", () => {
    expect(parseSessionSpec("blockers:4")).toEqual([
      { concept: "blockers", minutes: 4 },
    ]);
  });

  it("allows fractional minutes", () => {
    expect(parseSessionSpec("pot-odds:0.5")).toEqual([
      { concept: "pot-odds", minutes: 0.5 },
    ]);
  });

  it("tolerates whitespace around commas, colons, and values", () => {
    expect(parseSessionSpec("  pot-odds : 3 ,  hand-buckets:  5  ")).toEqual([
      { concept: "pot-odds", minutes: 3 },
      { concept: "hand-buckets", minutes: 5 },
    ]);
  });

  it("throws with the valid concept ids for an unknown concept", () => {
    expect(() => parseSessionSpec("not-a-concept:3")).toThrow(
      /Unknown concept "not-a-concept".*pot-odds/,
    );
  });

  it("throws for non-positive minutes", () => {
    expect(() => parseSessionSpec("pot-odds:0")).toThrow(/positive number/);
    expect(() => parseSessionSpec("pot-odds:-2")).toThrow(/positive number/);
  });

  it("throws for non-numeric minutes", () => {
    expect(() => parseSessionSpec("pot-odds:abc")).toThrow(/positive number/);
  });

  it("throws for a malformed token", () => {
    expect(() => parseSessionSpec("pot-odds")).toThrow(/Bad session segment/);
    expect(() => parseSessionSpec("pot-odds:3:extra")).toThrow(/Bad session segment/);
  });

  it("throws for an empty spec", () => {
    expect(() => parseSessionSpec("")).toThrow(/empty/);
    expect(() => parseSessionSpec("   ")).toThrow(/empty/);
  });
});

describe("describeSession", () => {
  it("renders concept minutes joined with + and a total", () => {
    expect(
      describeSession([
        { concept: "pot-odds", minutes: 3 },
        { concept: "hand-buckets", minutes: 5 },
      ]),
    ).toBe("pot-odds 3m + hand-buckets 5m (8m total)");
  });

  it("formats fractional minutes without trailing zeros", () => {
    expect(
      describeSession([
        { concept: "pot-odds", minutes: 1.5 },
        { concept: "decision", minutes: 0.5 },
      ]),
    ).toBe("pot-odds 1.5m + decision 0.5m (2m total)");
  });

  it("describes the default session", () => {
    expect(describeSession(DEFAULT_SESSION)).toBe(
      "pot-odds 2m + decision 2m + hand-buckets 3m + blockers 3m (10m total)",
    );
  });

  it("describes a single segment", () => {
    expect(describeSession([{ concept: "blockers", minutes: 4 }])).toBe(
      "blockers 4m (4m total)",
    );
  });
});
