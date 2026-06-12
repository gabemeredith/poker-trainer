import { describe, expect, it } from "vitest";

import { BADGES, BADGE_BY_ID, checkBadges } from "./achievements.js";
import { emptyProfile, recordAnswer, type PlayerProfile } from "./profile.js";
import type { SessionReport } from "./report.js";

const DAY = Date.parse("2024-03-01T12:00:00.000Z");

function report(over: Partial<SessionReport> = {}): SessionReport {
  return {
    total: 10,
    correct: 10,
    accuracy: 1,
    avgMs: 2000,
    xpGained: 100,
    levelBefore: 1,
    levelAfter: 1,
    leveledUp: false,
    streakCurrent: 1,
    perConcept: [],
    weakest: null,
    bestStreakInSession: 0,
    ...over,
  };
}

describe("checkBadges", () => {
  it("unlocks First Blood on the first correct answer", () => {
    const p = emptyProfile(DAY);
    recordAnswer(p, "pot-odds", true, 1000, DAY);
    const newly = checkBadges(p, report({ total: 1, correct: 1, bestStreakInSession: 1 }));
    expect(newly.map((b) => b.id)).toContain("first-blood");
    expect(p.badges).toContain("first-blood");
  });

  it("does not re-award an already-owned badge", () => {
    const p = emptyProfile(DAY);
    p.badges.push("first-blood");
    recordAnswer(p, "pot-odds", true, 1000, DAY);
    const newly = checkBadges(p, report());
    expect(newly.map((b) => b.id)).not.toContain("first-blood");
  });

  it("unlocks Flawless and Quick Draw for a perfect fast session", () => {
    const p = emptyProfile(DAY);
    recordAnswer(p, "pot-odds", true, 1000, DAY);
    const newly = checkBadges(p, report({ total: 8, correct: 8, accuracy: 1, avgMs: 1500 }));
    const ids = newly.map((b) => b.id);
    expect(ids).toContain("flawless");
    expect(ids).toContain("quick-draw");
  });

  it("does not unlock Flawless on a sub-5-question perfect session", () => {
    const p = emptyProfile(DAY);
    const newly = checkBadges(p, report({ total: 3, correct: 3, accuracy: 1 }));
    expect(newly.map((b) => b.id)).not.toContain("flawless");
  });

  it("unlocks Hot Streak at a 10-answer in-session run", () => {
    const p = emptyProfile(DAY);
    const newly = checkBadges(p, report({ bestStreakInSession: 10 }));
    expect(newly.map((b) => b.id)).toContain("hot-streak");
  });

  it("unlocks Range Reader after 25 correct range reads", () => {
    const p = emptyProfile(DAY);
    for (let i = 0; i < 25; i++) recordAnswer(p, "range-reading", true, 1000, DAY);
    const newly = checkBadges(p, null);
    expect(newly.map((b) => b.id)).toContain("range-reader");
  });

  it("every badge has a unique id present in BADGE_BY_ID", () => {
    const ids = new Set(BADGES.map((b) => b.id));
    expect(ids.size).toBe(BADGES.length);
    for (const b of BADGES) expect(BADGE_BY_ID[b.id]).toBe(b);
  });

  it("checkBadges works with a null report (profile-only badges)", () => {
    const p: PlayerProfile = emptyProfile(DAY);
    recordAnswer(p, "pot-odds", true, 1000, DAY);
    expect(() => checkBadges(p, null)).not.toThrow();
    expect(p.badges).toContain("first-blood");
  });
});
