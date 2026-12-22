import { cache } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { canDoubtAt, collegeForEmail as getCollegeForEmail, getCollegeBySlug, getCollegeOptions } from "./colleges";
import { relationshipWith } from "./friends";
import { getGlobalRankFor, getLeaderboard, getLiftBoards, getLiftTitles, getMostTrusted, getRankFor, type BoardScope } from "./leaderboard";
import { doubtedBy, getLifterByEmail, getLifterById, getLifterByUsername, getLiftsFor } from "./lifters";
import { unseenCountFor } from "./notifications";

/*
  Cached reads for pages. Every board, profile and college a visitor sees
  comes from here, so 500 people looking at the same board cost the
  database one query, not 2,000 a minute, and a visitor arriving while
  Neon sleeps gets the cached page instead of waiting for it to wake.

  "remote" keeps entries in Vercel's shared Runtime Cache (free on Hobby,
  paused rather than billed past its allotment), not per-server memory,
  which is gone between requests on serverless.

  Every write action calls updateTag(DATA_TAG), so a cached board is never
  wrong: the daily revalidate is a safety net, not the freshness plan.

  Signed-in reads are cached too (the viewer, their unread count, their
  friend status and doubts on a profile). Uncached, they put a database
  query in front of every page a signed-in lifter opened, and once someone
  signs in they stay signed in — so in practice every regular user's every
  page view woke Neon, and the shared cache above saved nothing for them.
  Server actions deliberately keep using the uncached functions, so a save
  and its "you passed X" check always read the database itself.
*/
export const DATA_TAG = "data";

/**
 * One lifter's notifications. Separate from DATA_TAG because reading your
 * notifications is a write nobody else needs to see: clearing every board
 * in the app each time someone opens their bell would be wasted rebuilds.
 */
export const notificationsTag = (email: string) => `notifications:${email}`;

function shared() {
  cacheTag(DATA_TAG);
  // Served instantly for a week after the last refresh; refreshed in the
  // background at most daily. Every save already clears the cache at once
  // (updateTag above), so the background refresh only ever rebuilds data
  // that hasn't changed — hourly, that woke the database up to 24 times a
  // day for nothing. Only a week of zero visits makes someone wait.
  //
  // If you edit the database by hand, the change shows on the next save
  // anyone makes through the app, or within a day.
  cacheLife({ stale: 300, revalidate: 24 * 3600, expire: 7 * 24 * 3600 });
}

// React's cache() on top dedupes within one request: metadata and the page
// body both ask for the same college or lifter.
export const collegeBySlug = cache(async (slug: string) => {
  "use cache: remote";
  shared();
  return getCollegeBySlug(slug);
});

export async function collegeOptions() {
  "use cache: remote";
  shared();
  return getCollegeOptions();
}

export async function leaderboard(scope: BoardScope) {
  "use cache: remote";
  shared();
  return getLeaderboard(scope);
}

export async function liftBoardsFor(scope: BoardScope) {
  "use cache: remote";
  shared();
  return getLiftBoards(scope);
}

export async function rankFor(lifterId: string, knownCollegeId?: number) {
  "use cache: remote";
  shared();
  return getRankFor(lifterId, knownCollegeId);
}

export async function globalRankFor(lifterId: string) {
  "use cache: remote";
  shared();
  return getGlobalRankFor(lifterId);
}

export const lifterByUsername = cache(async (username: string) => {
  "use cache: remote";
  shared();
  return getLifterByUsername(username.toLowerCase());
});

// The signed-in viewer. Every page with a session asks this first, so uncached
// it put a database round trip (or a Neon wake-up) in front of every page.
export const lifterByEmail = cache(async (email: string) => {
  "use cache: remote";
  shared();
  return getLifterByEmail(email);
});

export const lifterById = cache(async (id: string) => {
  "use cache: remote";
  shared();
  return getLifterById(id);
});

export async function liftsFor(lifterId: string) {
  "use cache: remote";
  shared();
  return getLiftsFor(lifterId);
}

/** Who holds "Most trusted" at each college, for profiles and You. */
export async function mostTrusted() {
  "use cache: remote";
  shared();
  return getMostTrusted();
}

/** Who holds #1 squat, bench and deadlift at each college. */
export async function liftTitles() {
  "use cache: remote";
  shared();
  return getLiftTitles();
}

/** Which institute an email belongs to, for the locked college field on You. */
export async function collegeForEmail(email: string) {
  "use cache: remote";
  shared();
  return getCollegeForEmail(email);
}

/** May this signed-in email doubt lifts at this college? */
export async function canDoubt(email: string, collegeId: number) {
  "use cache: remote";
  shared();
  return canDoubtAt(email, collegeId);
}

/**
 * The unread count behind the bell on You and the dot on the tab bar —
 * the dot is on every page, so this is the read a signed-in lifter makes
 * most. Every action that creates a notification already clears DATA_TAG;
 * markNotificationsSeenAction clears this lifter's own tag.
 */
export async function unseenCount(email: string) {
  "use cache: remote";
  shared();
  // Both tags in one call: other people's actions create notifications
  // (DATA_TAG); reading them clears just this lifter's.
  cacheTag(DATA_TAG, notificationsTag(email));
  return unseenCountFor(email);
}

/** Friend status between the viewer and a profile. friendAction clears it. */
export async function relationship(viewerId: string, lifterId: string) {
  "use cache: remote";
  shared();
  return relationshipWith(viewerId, lifterId);
}

/**
 * Which of a profile's lifts the viewer has doubted. An array, not the Set
 * doubtedBy returns, so the cache stores plain data; callers wrap it.
 */
export async function doubtsBy(viewerId: string, lifterId: string) {
  "use cache: remote";
  shared();
  return [...(await doubtedBy(viewerId, lifterId))];
}
