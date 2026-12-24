import { NextRequest, NextResponse } from "next/server";
import { NAMES } from "../../../database";
import { userIndexFromId, userInfo } from "../../../lib/users";

/**
 * Get users' info from their ID
 * For `resolveUsers` in Providers.tsx
 *
 * Unknown IDs → undefined in their place, which Liveblocks shows as an
 * unknown user.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const userIds = searchParams.getAll("userIds");

  if (userIds.length === 0) {
    return new NextResponse("Missing userIds", { status: 400 });
  }

  return NextResponse.json(
    userIds.map((userId) => {
      const index = userIndexFromId(userId, NAMES.length);
      return index === null ? undefined : userInfo(index, NAMES);
    })
  );
}
