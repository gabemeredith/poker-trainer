import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { CONCEPT_IDS } from "./concepts.js";
import {
  PROFILE_VERSION,
  RECENT_WINDOW,
  accuracy,
  avgMs,
  emptyProfile,
  level,
  loadProfile,
  recentAccuracy,
  recordAnswer,
  saveProfile,
  type PlayerProfile,
} from "./profile.js";

// Known UTC days.
const DAY1 = Date.parse("2024-01-10T12:00:00.000Z"); // 2024-01-10
const DAY1_LATER = Date.parse("2024-01-10T20:00:00.000Z"); // same day
const DAY2 = Date.parse("2024-01-11T08:00:00.000Z"); // next day
const DAY4 = Date.parse("2024-01-13T08:00:00.000Z"); // gap

const tmpFiles: string[] = [];
function tmpPath(name: string): string {
  const p = path.join(os.tmpdir(), `pt-${process.pid}-${Math.random().toString(36).slice(2)}-${name}`);
  tmpFiles.push(p);
  return p;
}

afterEach(() => {
  for (const p of tmpFiles.splice(0)) {
    try {
      fs.rmSync(p, { force: true });
    } catch {
      /* ignore */
    }
  }
});

describe("emptyProfile", () => {
  it("has zeroed concepts, no xp, empty streak", () => {
    const p = emptyProfile(DAY1);
    expect(p.version).toBe(PROFILE_VERSION);
    expect(p.createdAt).toBe(DAY1);
    expect(p.xp).toBe(0);
    expect(p.streak).toEqual({ current: 0, best: 0, lastDayISO: "" });
    for (const id of CONCEPT_IDS) {
      expect(p.concepts[id]).toEqual({
        attempts: 0,
        correct: 0,
        totalMs: 0,
        recent: [],
        lastSeenAt: 0,
      });
    }
  });
});

describe("recordAnswer xp + speed bonus", () => {
  it("wrong answer gives 0 xp but counts the attempt", () => {
    const p = emptyProfile(DAY1);
    const { xpGained } = recordAnswer(p, "pot-odds", false, 3000, DAY1);
    expect(xpGained).toBe(0);
    expect(p.xp).toBe(0);
    expect(p.concepts["pot-odds"].attempts).toBe(1);
    expect(p.concepts["pot-odds"].correct).toBe(0);
    expect(p.concepts["pot-odds"].recent).toEqual([false]);
    expect(p.concepts["pot-odds"].lastSeenAt).toBe(DAY1);
  });

  it("fast correct answer gives 10 + up to 5 speed bonus", () => {
    const p = emptyProfile(DAY1);
    expect(recordAnswer(p, "pot-odds", true, 500, DAY1).xpGained).toBe(15); // <1s -> +5
  });

  it("slow correct answer gives 10 + 0 bonus", () => {
    const p = emptyProfile(DAY1);
    expect(recordAnswer(p, "pot-odds", true, 6000, DAY1).xpGained).toBe(10);
    expect(p.concepts["pot-odds"].totalMs).toBe(6000);
  });

  it("mid-speed correct answer scales the bonus", () => {
    const p = emptyProfile(DAY1);
    expect(recordAnswer(p, "pot-odds", true, 2500, DAY1).xpGained).toBe(13); // 5 - floor(2.5)=2
  });
});

describe("recordAnswer recent[] window", () => {
  it("caps at RECENT_WINDOW keeping the newest", () => {
    const p = emptyProfile(DAY1);
    for (let i = 0; i < RECENT_WINDOW + 5; i++) {
      recordAnswer(p, "decision", i % 2 === 0, 1000, DAY1);
    }
    const recent = p.concepts.decision.recent;
    expect(recent.length).toBe(RECENT_WINDOW);
    // newest last: last pushed was i = RECENT_WINDOW+4 -> even -> true
    expect(recent[recent.length - 1]).toBe(true);
    expect(p.concepts.decision.attempts).toBe(RECENT_WINDOW + 5);
  });
});

describe("recordAnswer streak", () => {
  it("same day does not bump current", () => {
    const p = emptyProfile(DAY1);
    recordAnswer(p, "pot-odds", true, 1000, DAY1);
    expect(p.streak.current).toBe(1);
    recordAnswer(p, "pot-odds", true, 1000, DAY1_LATER);
    expect(p.streak.current).toBe(1);
    expect(p.streak.lastDayISO).toBe("2024-01-10");
  });

  it("consecutive day increments", () => {
    const p = emptyProfile(DAY1);
    recordAnswer(p, "pot-odds", true, 1000, DAY1);
    recordAnswer(p, "pot-odds", true, 1000, DAY2);
    expect(p.streak.current).toBe(2);
    expect(p.streak.best).toBe(2);
    expect(p.streak.lastDayISO).toBe("2024-01-11");
  });

  it("gap resets current but best is retained", () => {
    const p = emptyProfile(DAY1);
    recordAnswer(p, "pot-odds", true, 1000, DAY1);
    recordAnswer(p, "pot-odds", true, 1000, DAY2);
    expect(p.streak.best).toBe(2);
    recordAnswer(p, "pot-odds", true, 1000, DAY4); // gap
    expect(p.streak.current).toBe(1);
    expect(p.streak.best).toBe(2);
  });
});

describe("loadProfile resilience", () => {
  it("returns emptyProfile for a missing file", () => {
    const p = loadProfile(tmpPath("missing.json"), DAY1);
    expect(p).toEqual(emptyProfile(DAY1));
  });

  it("returns emptyProfile for corrupt JSON", () => {
    const fp = tmpPath("corrupt.json");
    fs.writeFileSync(fp, "{ not valid json ", "utf8");
    const p = loadProfile(fp, DAY1);
    expect(p).toEqual(emptyProfile(DAY1));
  });

  it("returns emptyProfile for wrong version", () => {
    const fp = tmpPath("wrongver.json");
    const old = emptyProfile(DAY1);
    (old as { version: number }).version = 999;
    fs.writeFileSync(fp, JSON.stringify(old), "utf8");
    expect(loadProfile(fp, DAY1)).toEqual(emptyProfile(DAY1));
  });

  it("save then load round-trips", () => {
    const fp = tmpPath("rt.json");
    const p = emptyProfile(DAY1);
    recordAnswer(p, "preflop", true, 800, DAY1);
    recordAnswer(p, "decision", false, 4000, DAY2);
    saveProfile(fp, p);
    expect(loadProfile(fp, DAY4)).toEqual(p);
  });

  it("backfills a missing concept key", () => {
    const fp = tmpPath("backfill.json");
    const p = emptyProfile(DAY1) as PlayerProfile & { concepts: Record<string, unknown> };
    recordAnswer(p as PlayerProfile, "pot-odds", true, 1000, DAY1);
    delete p.concepts.preflop;
    fs.writeFileSync(fp, JSON.stringify(p), "utf8");
    const loaded = loadProfile(fp, DAY4);
    expect(loaded.concepts.preflop).toEqual({
      attempts: 0,
      correct: 0,
      totalMs: 0,
      recent: [],
      lastSeenAt: 0,
    });
    // preserved existing stat
    expect(loaded.concepts["pot-odds"].attempts).toBe(1);
  });

  it("backfills course progress for a legacy profile without a course field", () => {
    const fp = tmpPath("legacy-course.json");
    const p = emptyProfile(DAY1) as PlayerProfile & { course?: unknown };
    delete p.course; // simulate a profile saved before the course shipped
    fs.writeFileSync(fp, JSON.stringify(p), "utf8");
    const loaded = loadProfile(fp, DAY4);
    expect(loaded.course).toEqual({
      placementDone: false,
      baseDifficulty: 0.4,
      highestCompleted: 0,
      lastLessonDayISO: "",
      streak: { current: 0, best: 0 },
    });
  });

  it("preserves stored course progress on load", () => {
    const fp = tmpPath("course-rt.json");
    const p = emptyProfile(DAY1);
    p.course = {
      placementDone: true,
      baseDifficulty: 0.6,
      highestCompleted: 13,
      lastLessonDayISO: "2024-01-10",
      streak: { current: 3, best: 5 },
    };
    saveProfile(fp, p);
    expect(loadProfile(fp, DAY4).course).toEqual(p.course);
  });
});

describe("level thresholds", () => {
  it("matches 50 * (N-1)^2 boundaries", () => {
    expect(level(0)).toBe(1);
    expect(level(49)).toBe(1);
    expect(level(50)).toBe(2);
    expect(level(199)).toBe(2);
    expect(level(200)).toBe(3);
    expect(level(450)).toBe(4);
    expect(level(800)).toBe(5);
  });
});

describe("stat helpers edge cases", () => {
  it("zero attempts -> 0 for accuracy/recentAccuracy/avgMs", () => {
    const stat = emptyProfile(DAY1).concepts["pot-odds"];
    expect(accuracy(stat)).toBe(0);
    expect(recentAccuracy(stat)).toBe(0);
    expect(avgMs(stat)).toBe(0);
  });

  it("computes accuracy, recentAccuracy, avgMs", () => {
    const p = emptyProfile(DAY1);
    recordAnswer(p, "pot-odds", true, 1000, DAY1);
    recordAnswer(p, "pot-odds", false, 3000, DAY1);
    const stat = p.concepts["pot-odds"];
    expect(accuracy(stat)).toBe(0.5);
    expect(recentAccuracy(stat)).toBe(0.5);
    expect(avgMs(stat)).toBe(2000);
  });
});
