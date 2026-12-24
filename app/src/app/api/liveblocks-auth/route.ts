import { Liveblocks } from "@liveblocks/node";
import { NAMES } from "../../../database";
import { NextRequest, NextResponse } from "next/server";
import { ROOM_PREFIX, roomToCreate } from "../../../lib/rooms";
import { userIndexFrom, userInfo } from "../../../lib/users";

/**
 * Authenticating your Liveblocks application
 * https://liveblocks.io/docs/api-reference/authentication
 */

export async function POST(request: NextRequest) {
  // Checked before creating the client: `new Liveblocks()` throws on a
  // missing or malformed key, which would be a 500 (retried forever by the
  // client). A 403 makes the client stop and show "Couldn't connect".
  const secret = process.env.LIVEBLOCKS_SECRET_KEY;
  if (!secret?.startsWith("sk_")) {
    return new NextResponse("Missing or invalid LIVEBLOCKS_SECRET_KEY", {
      status: 403,
    });
  }
  const liveblocks = new Liveblocks({ secret });

  // Make sure the room exists before anyone uses it. Otherwise, on the very
  // first visit to a new room, loading its comments can reach Liveblocks
  // before the room exists, and Liveblocks then disables the comment box
  // until a reload. (Unreadable body = no room.)
  const signInRequest: unknown = await request.json().catch(() => null);
  const room = roomToCreate(signInRequest);
  if (room) {
    try {
      await liveblocks.getOrCreateRoom(room, { defaultAccesses: [] });
    } catch (error) {
      // Not fatal: signing in below still works, and reports key problems.
      console.error(`Couldn't create room "${room}":`, error);
    }
  }

  // The tab's user (sent by Providers.tsx, the same for every sign-in from
  // that tab), so the live connection and the comments are one person.
  // Missing or invalid: a random one.
  const userIndex =
    userIndexFrom(signInRequest, NAMES.length) ??
    Math.floor(Math.random() * NAMES.length);

  // Create a session for the current user (access token auth)
  const session = liveblocks.prepareSession(`user-${userIndex}`, {
    userInfo: userInfo(userIndex, NAMES),
  });

  // Use a naming pattern to allow access to rooms with a wildcard
  session.allow(`${ROOM_PREFIX}*`, ["*:write"]);

  // Authorize the user and return the result
  const { status, body } = await session.authorize();
  return new NextResponse(body, { status });
}
