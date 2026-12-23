import { useThreads } from "@liveblocks/react/suspense";
import { Composer, Thread } from "@liveblocks/react-ui";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Selection } from "../lib/selection";

/**
 * Phones: the open thread, or the box for a new comment, in a panel fixed
 * to the bottom of the screen (instead of a popup beside the pin).
 *
 * Rendered into <body>, outside the canvas, so the canvas's touch and
 * wheel handling (which pans and zooms the image) doesn't stop the panel
 * from scrolling.
 */
export function CommentPanel({
  selection,
  onClose,
}: {
  selection: Exclude<Selection, null>;
  onClose: () => void;
}) {
  const { threads } = useThreads();

  // Esc closes the panel, as it closes the popups on larger screens.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  let content;
  if (selection.kind === "thread") {
    const thread = threads.find((t) => t.id === selection.id);
    if (!thread) return null; // deleted: the selection is cleared elsewhere
    content = <Thread thread={thread} />;
  } else {
    // A new comment, saved on the tapped spot of the image.
    content = (
      <Composer
        metadata={{ x: selection.spot.x, y: selection.spot.y }}
        onComposerSubmit={onClose}
        autoFocus
      />
    );
  }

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
      {content}
    </aside>,
    document.body
  );
}
