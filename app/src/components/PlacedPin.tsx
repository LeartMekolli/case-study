import { CommentPin } from "@liveblocks/react-ui";
import { ComponentProps } from "react";
import { Point } from "../lib/viewport";

/**
 * A Liveblocks comment pin drawn at `position` (canvas pixels, from
 * imageToScreen). corner="top-left": the pin's pointed corner is the
 * anchored spot. Any other props (userId, data-*, onClick…) go to the pin.
 */
export function PlacedPin({
  position,
  ...props
}: { position: Point } & Omit<
  ComponentProps<typeof CommentPin>,
  "corner" | "style"
>) {
  return (
    <CommentPin
      {...props}
      corner="top-left"
      className="comment-pin"
      style={{ transform: `translate(${position.x}px, ${position.y}px)` }}
    />
  );
}
