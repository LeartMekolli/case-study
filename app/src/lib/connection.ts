import { Status } from "@liveblocks/client";

// What the user reads. Short, plain, and says what to do next.
export const CONNECTING = "Connecting to comments…";
export const LOST = "Connection lost. Trying to reconnect…";
export const FAILED = "Couldn't connect to comments.";
export const LOAD_FAILED = "Couldn't load comments.";
export const OFFLINE_SEND =
  "You're offline — your comment wasn't sent. Try again when you're back online.";
export const OFFLINE_REPLY = "You're offline — your reply wasn't sent.";
export const SERVER_SEND = "Couldn't send your comment. Please try again.";

/** Comments not ready after this long → "Connecting…". */
export const SLOW_MS = 3000;
/** Still not ready after this long → treat it as failed (offer Retry). */
export const STUCK_MS = 15000;

/**
 * What we know about the comments connection:
 * - crashed: the comments layer threw an error (caught by the error
 *   boundary in page.tsx)
 * - lost: Liveblocks says the connection dropped (for more than 5s)
 * - failed: Liveblocks gave up, or signing in failed
 * - slow / stuck: comments still not ready after SLOW_MS / STUCK_MS
 */
export type ConnectionState = {
  crashed: boolean;
  lost: boolean;
  failed: boolean;
  slow: boolean;
  stuck: boolean;
};

export type BannerMessage = { text: string; canRetry: boolean };

/**
 * The banner to show, or null for none. The most serious problem wins:
 * crashed > failed > lost > connecting.
 */
export function connectionMessage(state: ConnectionState): BannerMessage | null {
  if (state.crashed) return { text: LOAD_FAILED, canRetry: true };
  if (state.failed || state.stuck) return { text: FAILED, canRetry: true };
  if (state.lost) return { text: LOST, canRetry: false };
  if (state.slow) return { text: CONNECTING, canRetry: false };
  return null;
}

/**
 * Only send when connected. Offline, Liveblocks would drop the comment
 * without reporting an error, so we stop the send and keep the text.
 * `browserOnline` (navigator.onLine) covers the few seconds before
 * Liveblocks notices the connection is gone.
 */
export function canSend(status: Status, browserOnline: boolean): boolean {
  return browserOnline && status === "connected";
}
