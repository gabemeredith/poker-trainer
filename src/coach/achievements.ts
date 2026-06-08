/**
 * Achievements (badges).
 *
 * Each badge has a pure `earned` predicate over the post-session profile and the
 * session report. `checkBadges` unlocks any newly-earned badges (mutating
 * `profile.badges`) and returns them so the UI can celebrate. Badges are sticky:
 * once earned they stay earned, even if later sessions don't meet the bar.
 */

import { CONCEPT_IDS, type ConceptId } from "./concepts.js";
import { level, type PlayerProfile } from "./profile.js";
import type { SessionReport } from "./report.js";

export interface BadgeContext {
  profile: PlayerProfile;
  /** The session just played, or null when checking outside a session. */
  report: SessionReport | null;
}

export interface Badge {
  id: string;
  icon: string;
  name: string;
  description: string;
  earned(ctx: BadgeContext): boolean;
}

function totalAttempts(p: PlayerProfile): number {
  return CONCEPT_IDS.reduce((n, id) => n + p.concepts[id].attempts, 0);
}

function totalCorrect(p: PlayerProfile): number {
  return CONCEPT_IDS.reduce((n, id) => n + p.concepts[id].correct, 0);
}

function conceptCorrect(p: PlayerProfile, id: ConceptId): number {
  return p.concepts[id].correct;
}

export const BADGES: Badge[] = [
  {
    id: "first-blood",
    icon: "🩸",
    name: "First Blood",
    description: "Answer your first question correctly.",
    earned: ({ profile }) => totalCorrect(profile) >= 1,
  },
  {
    id: "hot-streak",
    icon: "🔥",
    name: "Hot Streak",
    description: "Get 10 correct answers in a row in one session.",
    earned: ({ report }) => (report?.bestStreakInSession ?? 0) >= 10,
  },
  {
    id: "flawless",
    icon: "💎",
    name: "Flawless",
    description: "Finish a session of 5+ questions with 100% accuracy.",
    earned: ({ report }) => report !== null && report.total >= 5 && report.accuracy === 1,
  },
  {
    id: "quick-draw",
    icon: "⚡",
    name: "Quick Draw",
    description: "Average under 3 seconds per answer over a 5+ question session.",
    earned: ({ report }) => report !== null && report.total >= 5 && report.avgMs < 3000,
  },
  {
    id: "range-reader",
    icon: "🃏",
    name: "Range Reader",
    description: "Correctly read 25 villain ranges.",
    earned: ({ profile }) => conceptCorrect(profile, "range-reading") >= 25,
  },
  {
    id: "bluff-catcher",
    icon: "🎣",
    name: "Bluff Catcher",
    description: "Win 25 bluff-catching spots.",
    earned: ({ profile }) => conceptCorrect(profile, "bluff-catch") >= 25,
  },
  {
    id: "high-roller",
    icon: "🏆",
    name: "High Roller",
    description: "Reach level 5.",
    earned: ({ profile }) => level(profile.xp) >= 5,
  },
  {
    id: "centurion",
    icon: "💯",
    name: "Centurion",
    description: "Answer 100 questions in total.",
    earned: ({ profile }) => totalAttempts(profile) >= 100,
  },
  {
    id: "regular",
    icon: "📅",
    name: "Regular",
    description: "Build a 7-day playing streak.",
    earned: ({ profile }) => profile.streak.best >= 7,
  },
];

/** Badge lookup by id. */
export const BADGE_BY_ID: Record<string, Badge> = Object.fromEntries(
  BADGES.map((b) => [b.id, b]),
);

/**
 * Unlock any newly-earned badges. Mutates `profile.badges` (adding ids) and
 * returns the badges unlocked by this check, in definition order.
 */
export function checkBadges(profile: PlayerProfile, report: SessionReport | null): Badge[] {
  const owned = new Set(profile.badges);
  const ctx: BadgeContext = { profile, report };
  const newly: Badge[] = [];
  for (const badge of BADGES) {
    if (owned.has(badge.id)) continue;
    if (badge.earned(ctx)) {
      profile.badges.push(badge.id);
      owned.add(badge.id);
      newly.push(badge);
    }
  }
  return newly;
}
