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
