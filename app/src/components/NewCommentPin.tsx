import { useSelf } from "@liveblocks/react/suspense";
import { CommentPin, FloatingComposer } from "@liveblocks/react-ui";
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
  onOpenChange,
  onSubmit,
}: {
  spot: Spot;
  position: Point;
  // Which way the popup opens (from choosePlacement).
  placement: Placement;
  onOpenChange: (open: boolean) => void;
  onSubmit: () => void;
}) {
  const userId = useSelf((me) => me.id);

  return (
    <FloatingComposer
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
