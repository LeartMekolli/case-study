import { CommentPin } from "@liveblocks/react-ui";
import { Point } from "../lib/viewport";

/**
 * A comment pin on phones: no popup next to it (the thread opens in the
 * bottom panel instead). Tapping it calls `onSelect`, if given.
 */
export function PhonePin({
  userId,
  position,
  onSelect,
}: {
  userId: string | undefined;
  position: Point;
  onSelect?: () => void;
}) {
  return (
    // corner="top-left": the pin's pointed corner is the anchored spot.
    <CommentPin
      userId={userId}
      corner="top-left"
      className="comment-pin"
      style={{ transform: `translate(${position.x}px, ${position.y}px)` }}
      onClick={onSelect}
    />
  );
}
