import { ThreadData } from "@liveblocks/client";
import { CommentPin, FloatingThread } from "@liveblocks/react-ui";
import { Point } from "../lib/viewport";

/**
 * A comment pin at `position` (screen pixels, worked out from the thread's
 * spot on the image), with its thread in a Liveblocks popup. Whether the
 * thread is open is decided by the canvas's selection, not by the pin.
 */
export function Pin({
  thread,
  position,
  open,
  onOpenChange,
}: {
  thread: ThreadData;
  position: Point;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    // side="right" for now; task 5 picks the side from the pin's position.
    <FloatingThread
      thread={thread}
      open={open}
      onOpenChange={onOpenChange}
      side="right"
    >
      {/* corner="top-left": the pin's pointed corner is the anchored spot. */}
      <CommentPin
        userId={thread.comments[0]?.userId}
        corner="top-left"
        className="comment-pin"
        style={{ transform: `translate(${position.x}px, ${position.y}px)` }}
      />
    </FloatingThread>
  );
}
