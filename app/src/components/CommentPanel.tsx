import { CommentBody, ThreadData } from "@liveblocks/client";
import { Composer, Thread } from "@liveblocks/react-ui";
import { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useEscape } from "../hooks/useEscape";
import { SubmitHandler } from "../hooks/useSendGuards";
import { Spot } from "../lib/anchor";

/**
 * Phones: a panel fixed to the bottom of the screen (instead of a popup
 * beside the pin), with a × and Esc to close. Holds a PhoneThread or a
 * PhoneComposer.
 *
 * Rendered into <body>, outside the canvas, so the canvas's touch and
 * wheel handling (which pans and zooms the image) doesn't stop the panel
 * from scrolling.
 */
export function CommentPanel({
  onClose,
  children,
}: {
  onClose: () => void;
  children: ReactNode;
}) {
  useEscape(onClose);

  return createPortal(
    // lb-root: use Liveblocks' theme colours, so the panel matches the
    // thread inside it in light and dark mode.
    <aside className="lb-root comment-panel">
      <button
        className="comment-panel-close"
        aria-label="Close comments"
        onClick={onClose}
      >
        ✕
      </button>
      {children}
    </aside>,
    document.body
  );
}

/** An existing thread in the panel, with its reply box. */
export function PhoneThread({
  thread,
  error,
  onReplySubmit,
}: {
  thread: ThreadData;
  // Why the last reply wasn't sent, shown in the emptied reply box.
  error: string | undefined;
  onReplySubmit: SubmitHandler;
}) {
  return (
    <Thread
      thread={thread}
      onComposerSubmit={onReplySubmit}
      overrides={error ? { THREAD_COMPOSER_PLACEHOLDER: error } : undefined}
    />
  );
}

/** The box for a new comment, saved on the tapped spot of the image. */
export function PhoneComposer({
  spot,
  draft,
  error,
  failedAt,
  onSubmit,
}: {
  spot: Spot;
  // After a failed send: the text to put back, and what went wrong.
  draft: CommentBody | undefined;
  error: string | undefined;
  failedAt: number | undefined;
  onSubmit: SubmitHandler;
}) {
  return (
    <Composer
      // A new key after a failed send remounts the box, so it refills.
      key={failedAt ?? "new"}
      defaultValue={draft}
      // Shown under the box by CSS (Liveblocks has no slot for it).
      data-error={error}
      metadata={{ x: spot.x, y: spot.y }}
      onComposerSubmit={onSubmit}
      autoFocus
    />
  );
}
