import { CommentPin } from "@liveblocks/react-ui";
import { Point } from "../lib/viewport";

/**
 * A comment pin on phones: no popup next to it (the thread opens in the
 * bottom panel instead). Tapping it calls `onSelect`, if given.
 */
export function PhonePin({
  userId,
  position,
  resolved,
  open,
  onSelect,
}: {
  userId: string | undefined;
  position: Point;
  // The thread is resolved: faded pin with a ✓ (globals.css).
  resolved?: boolean;
  // Its thread is showing in the panel.
  open?: boolean;
  onSelect?: () => void;
}) {
  return (
    // corner="top-left": the pin's pointed corner is the anchored spot.
    <CommentPin
      userId={userId}
      corner="top-left"
      className="comment-pin"
      data-resolved={resolved || undefined}
      // Same attribute Liveblocks' popup sets on larger screens, so a
      // resolved pin shows at full strength while its thread is open.
      data-state={open ? "open" : "closed"}
      style={{ transform: `translate(${position.x}px, ${position.y}px)` }}
      onClick={onSelect}
    />
  );
}
