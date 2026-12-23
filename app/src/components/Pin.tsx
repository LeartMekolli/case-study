import { ThreadData } from "@liveblocks/client";
import { CommentPin, FloatingThread } from "@liveblocks/react-ui";
import { SubmitHandler } from "../hooks/useSendGuards";
import { Placement } from "../lib/placement";
import { Point } from "../lib/viewport";

/**
 * A comment pin at `position` (screen pixels, worked out from the thread's
 * spot on the image), with its thread in a Liveblocks popup. Whether the
 * thread is open is decided by the canvas's selection, not by the pin.
 */
export function Pin({
  thread,
  position,
  placement,
  open,
  error,
  onOpenChange,
  onReplySubmit,
}: {
  thread: ThreadData;
  position: Point;
  // Which way the popup opens (from choosePlacement).
  placement: Placement;
  open: boolean;
  // Why the last reply wasn't sent, shown in the emptied reply box.
  error: string | undefined;
  onOpenChange: (open: boolean) => void;
  onReplySubmit: SubmitHandler;
}) {
  return (
    <FloatingThread
      thread={thread}
      open={open}
      onOpenChange={onOpenChange}
      side={placement.side}
      align={placement.align}
      onComposerSubmit={onReplySubmit}
      overrides={error ? { THREAD_COMPOSER_PLACEHOLDER: error } : undefined}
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
