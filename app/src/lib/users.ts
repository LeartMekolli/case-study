/*
 * Demo users are an index into `NAMES` (database.ts). Each browser tab
 * picks one and sends it with every sign-in (Providers.tsx), so all the
 * tokens Liveblocks asks for are the same person.
 */

/**
 * The user a sign-in request asks for: a whole number from 0 to
 * count − 1, or null if it's missing or anything else (then the sign-in
 * picks one at random). It comes from the browser, so it's checked.
 */
export function userIndexFrom(body: unknown, count: number): number | null {
  if (typeof body !== "object" || body === null) return null;
  const { userIndex } = body as Record<string, unknown>;
  return isUserIndex(userIndex, count) ? userIndex : null;
}

/** Whether `value` is a whole number from 0 to count − 1. */
export function isUserIndex(value: unknown, count: number): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value < count
  );
}

/**
 * The index in a Liveblocks user id (`user-3` → 3), or null if the id isn't
 * one of ours (another shape, or a number with no name).
 */
export function userIndexFromId(id: string, count: number): number | null {
  const match = /^user-(\d+)$/.exec(id);
  const index = match ? Number(match[1]) : null;
  return isUserIndex(index, count) ? index : null;
}

/**
 * The name for a Liveblocks user id (`user-0` → "Charlie Layne"), or the id
 * itself if it isn't one of ours, so something readable always shows.
 */
export function userName(id: string, names: readonly string[]): string {
  const index = userIndexFromId(id, names.length);
  return index === null ? id : names[index];
}

/** A demo user's name and picture, as Liveblocks shows them. */
export function userInfo(index: number, names: readonly string[]) {
  return {
    name: names[index],
    avatar: `https://liveblocks.io/avatars/avatar-${index}.png`,
  };
}
