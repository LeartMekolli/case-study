import { useSelf } from "@liveblocks/react/suspense";
import { CommentBody } from "@liveblocks/client";
import { CommentPin, FloatingComposer } from "@liveblocks/react-ui";
import { SubmitHandler } from "../hooks/useSendGuards";
import { Spot } from "../lib/anchor";
import { Placement } from "../lib/placement";
import { Point } from "../lib/viewport";

/**
 * The comment box for a new comment, opened where the image was tapped.
 * Sending creates a Liveblocks thread with the spot on the image as its
 * metadata, so every user sees the pin on the same spot.
 */
export function NewCommentPin({
  spot,
  position,
  placement,
  draft,
  error,
  failedAt,
  onOpenChange,
  onSubmit,
}: {
  spot: Spot;
  position: Point;
  // Which way the popup opens (from choosePlacement).
  placement: Placement;
  // After a failed send: the text to put back, and what went wrong.
  draft: CommentBody | undefined;
  error: string | undefined;
  failedAt: number | undefined;
  onOpenChange: (open: boolean) => void;
  onSubmit: SubmitHandler;
}) {
  const userId = useSelf((me) => me.id);

  return (
    <FloatingComposer
      // A new key after a failed send remounts the box, so it refills.
      key={failedAt ?? "new"}
      defaultValue={draft}
      // Shown under the box by CSS (Liveblocks has no slot for it).
      data-error={error}
      open
      onOpenChange={onOpenChange}
      side={placement.side}
      align={placement.align}
      metadata={{ x: spot.x, y: spot.y }}
      onComposerSubmit={onSubmit}
    >
      <CommentPin
        userId={userId}
        corner="top-left"
        className="comment-pin"
        style={{ transform: `translate(${position.x}px, ${position.y}px)` }}
      />
    </FloatingComposer>
  );
}
