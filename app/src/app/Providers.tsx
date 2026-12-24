"use client";

import { LiveblocksProvider } from "@liveblocks/react";
import { PropsWithChildren, Suspense } from "react";
import { NAMES } from "../database";
import { isUserIndex } from "../lib/users";

export function Providers({ children }: PropsWithChildren) {
  return (
    <LiveblocksProvider
      // Signs in as this tab's user (see tabUserIndex). Liveblocks asks for
      // a token more than once (the live connection and loading the
      // comments start together), and every answer must be the same
      // person. A function, because the plain endpoint can't send it.
      authEndpoint={signIn}
      // The free-plan badge defaults to bottom-right, on top of our zoom
      // controls; move it to the free corner.
      badgeLocation="bottom-left"
      // Send presence (live cursors) up to every 16ms, about once a frame.
      // The default, 100ms, makes cursors jump.
      throttle={16}
      // Closing the tab while a comment is still being saved shows the
      // browser's "Leave site?" warning.
      preventUnsavedChanges
      // Get users' info from their ID
      resolveUsers={async ({ userIds }) => {
        const searchParams = new URLSearchParams(
          userIds.map((userId) => ["userIds", userId])
        );
        const response = await fetch(`/api/users?${searchParams}`);

        if (!response.ok) {
          throw new Error("Problem resolving users");
        }

        const users = await response.json();
        return users;
      }}
      // Find a list of users that match the current search term
      resolveMentionSuggestions={async ({ text }) => {
        const response = await fetch(
          `/api/users/search?text=${encodeURIComponent(text)}`
        );

        if (!response.ok) {
          throw new Error("Problem resolving mention suggestions");
        }

        const userIds = await response.json();
        return userIds;
      }}
    >
      <Suspense>{children}</Suspense>
    </LiveblocksProvider>
  );
}

/**
 * Asks our sign-in route for a Liveblocks token, as the plain endpoint
 * would (`{ room }`), plus this tab's user. Errors are reported the way
 * Liveblocks does for the plain endpoint: a refusal (4xx) stops it
 * retrying, anything else is retried.
 */
async function signIn(room?: string) {
  const response = await fetch("/api/liveblocks-auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ room, userIndex: tabUserIndex() }),
  });
  if (!response.ok) {
    const reason = `${await response.text()} (${response.status})`;
    if (response.status < 500) return { error: "forbidden" as const, reason };
    throw new Error(reason);
  }
  return (await response.json()) as { token: string };
}

/** Where a tab remembers its user. */
const USER_KEY = "userIndex";

/**
 * This tab's demo user: picked at random the first time, then kept in
 * sessionStorage, which belongs to one tab and survives a reload. So two
 * tabs are two people, and a reload keeps you the same person.
 */
function tabUserIndex(): number {
  const saved = sessionStorage.getItem(USER_KEY);
  const index = saved === null ? null : Number(saved);
  if (isUserIndex(index, NAMES.length)) return index;

  const picked = Math.floor(Math.random() * NAMES.length);
  sessionStorage.setItem(USER_KEY, String(picked));
  return picked;
}
