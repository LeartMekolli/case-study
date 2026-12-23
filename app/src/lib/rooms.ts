/** Every room this app uses starts with this; the sign-in only allows these. */
export const ROOM_PREFIX = "liveblocks:examples:";

/**
 * Which room to create before signing someone in: the room named in the
 * sign-in request (Liveblocks sends `{ room }`), if it is one this app may
 * use. Anything else → null, so nobody can create other rooms through us.
 */
export function roomToCreate(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return null;
  const { room } = body as Record<string, unknown>;
  if (typeof room !== "string") return null;
  if (!room.startsWith(ROOM_PREFIX) || room === ROOM_PREFIX) return null;
  return room;
}
