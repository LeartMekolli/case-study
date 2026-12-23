import { useErrorListener, useStatus } from "@liveblocks/react/suspense";
import { ComposerSubmitComment } from "@liveblocks/react-ui";
import { FormEvent } from "react";
import { isValidSpot, Spot } from "../lib/anchor";
import {
  canSend,
  OFFLINE_REPLY,
  OFFLINE_SEND,
  SERVER_SEND,
} from "../lib/connection";
import { Selection } from "../lib/selection";

/** What Liveblocks' comment boxes call when Send is pressed. */
export type SubmitHandler = (
  comment: ComposerSubmitComment,
  event: FormEvent<HTMLFormElement>
) => void;

/**
 * Makes sure a failed send never loses a new comment's text:
 * - offline → the send is stopped before it starts (offline, Liveblocks
 *   would drop it without reporting anything), the text stays in the box
 * - the server rejects it → Liveblocks reports it; the box reopens at the
 *   same spot with the text
 * Replies are stopped offline too, with a message (their text can't be put
 * back: Liveblocks' reply box has no starting value).
 */
export function useSendGuards(select: (selection: Selection) => void) {
  const status = useStatus();

  useErrorListener((err) => {
    const context = err.context;
    if (context.type === "CREATE_THREAD_ERROR" && isValidSpot(context.metadata)) {
      const { x, y } = context.metadata;
      select({
        kind: "new",
        spot: { x, y },
        draft: context.body,
        error: SERVER_SEND,
        failedAt: Date.now(),
      });
    }
  });

  const onNewSubmit =
    (spot: Spot, onSent: () => void): SubmitHandler =>
    (comment, event) => {
      if (canSend(status, navigator.onLine)) return onSent();
      event.preventDefault(); // don't send
      // Liveblocks empties the box after any submit: refill it from `draft`.
      select({
        kind: "new",
        spot,
        draft: comment.body,
        error: OFFLINE_SEND,
        failedAt: Date.now(),
      });
    };

  const onReplySubmit =
    (threadId: string): SubmitHandler =>
    (_comment, event) => {
      if (canSend(status, navigator.onLine)) return select({ kind: "thread", id: threadId }); // clears any old error
      event.preventDefault(); // don't send
      select({ kind: "thread", id: threadId, error: OFFLINE_REPLY });
    };

  return { onNewSubmit, onReplySubmit };
}
