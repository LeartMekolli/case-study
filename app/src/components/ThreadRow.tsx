import { ThreadData } from "@liveblocks/client";
import { useUser } from "@liveblocks/react";
import { Timestamp } from "@liveblocks/react-ui/primitives";
import { memo, useEffect, useRef, useState } from "react";
import { threadLink } from "../lib/threadLink";
import { NAMES } from "../database";
import { commentText } from "../lib/threadList";

/** How long "Link copied" (or the error) shows, in ms. */
const COPY_MESSAGE_MS = 2000;

/**
 * One thread in the comments list: who started it and when, the first
 * comment's text (cut to two lines by CSS), the number of replies, and ✓
 * if resolved. Highlighted, and scrolled into view, while its thread is
 * open. A link button next to it copies a link to the thread.
 *
 * memo: a row only redraws when its thread or highlight changes.
 */
export const ThreadRow = memo(function ThreadRow({
  thread,
  active,
  onSelect,
}: {
  thread: ThreadData;
  active: boolean;
  onSelect: (threadId: string) => void;
}) {
  const [first, ...replies] = thread.comments;
  // Not the suspense version: a row shows straight away, and the name and
  // picture fill in once loaded (instead of the whole list waiting).
  const { user, error } = useUser(first?.userId ?? "");
  // Still loading: "…"; couldn't be loaded: say so.
  const name = error ? "Unknown user" : (user?.name ?? "…");
  const replyCount = replies.filter((comment) => !comment.deletedAt).length;
  const text = commentText(first?.body, NAMES);
  const copy = useCopyLink(thread.id);

  // When its thread opens (a click on its pin, or a link), scroll the list
  // so this row is in view. "nearest": no scrolling if it already is.
  const rowRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (active) rowRef.current?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <li
      ref={rowRef}
      className="thread-row"
      data-resolved={thread.resolved || undefined}
    >
      <button
        type="button"
        className="thread-row-main"
        aria-current={active || undefined}
        onClick={() => onSelect(thread.id)}
      >
        <span className="thread-row-head">
          {user?.avatar ? (
            <img className="thread-row-avatar" src={user.avatar} alt="" />
          ) : (
            <span className="thread-row-avatar" />
          )}
          <span className="thread-row-name">{name}</span>
          <Timestamp className="thread-row-time" date={thread.createdAt} />
          {thread.resolved && (
            <span className="thread-row-resolved" aria-label="Resolved">
              ✓
            </span>
          )}
        </span>
        <span className="thread-row-text">{text || "Deleted comment"}</span>
        {replyCount > 0 && (
          <span className="thread-row-replies">
            {replyCount} {replyCount === 1 ? "reply" : "replies"}
          </span>
        )}
      </button>
      <button
        type="button"
        className="thread-row-link"
        aria-label="Copy link to this comment"
        title="Copy link"
        onClick={copy.run}
      >
        <LinkIcon />
      </button>
      {copy.message && (
        <span className="thread-row-copied" role="status">
          {copy.message}
        </span>
      )}
    </li>
  );
});

/** A chain-link icon (two linked loops), in the text colour. */
function LinkIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
      <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
    </svg>
  );
}

/**
 * Copies a link to the thread (the page's address with `?thread=`), then
 * says whether it worked for COPY_MESSAGE_MS. The clipboard can be missing
 * or refuse (e.g. on plain http, or without permission): that's shown too.
 */
function useCopyLink(threadId: string) {
  // A new object on every copy (even with the same text), so a second
  // click restarts the COPY_MESSAGE_MS timer below.
  const [shown, setShown] = useState<{ text: string } | null>(null);

  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(null), COPY_MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [shown]);

  const run = async () => {
    try {
      await navigator.clipboard.writeText(threadLink(location.href, threadId));
      setShown({ text: "Link copied" });
    } catch {
      // navigator.clipboard missing (TypeError) or the browser refused.
      setShown({ text: "Couldn't copy the link" });
    }
  };

  return { message: shown?.text ?? null, run };
}
