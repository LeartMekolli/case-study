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
      // Focus the reply box on open, so you can type straight away (as in
      // Figma). Only with a mouse: on touch screens (tablets, phones in
      // landscape) it would pop up the on-screen keyboard over the thread.
      autoFocus={hasMouse()}
      // Liveblocks takes the cursor out of the reply box after each send.
      // With a mouse, keep it there so you can carry on typing; on touch
      // screens let it go, so the on-screen keyboard closes.
      blurComposerOnSubmit={!hasMouse()}
      overrides={error ? { THREAD_COMPOSER_PLACEHOLDER: error } : undefined}
    >
      {/* corner="top-left": the pin's pointed corner is the anchored spot. */}
      <CommentPin
        userId={thread.comments[0]?.userId}
        corner="top-left"
        className="comment-pin"
        // Resolved threads: faded pin with a ✓ (globals.css).
        data-resolved={thread.resolved || undefined}
        style={{ transform: `translate(${position.x}px, ${position.y}px)` }}
      />
    </FloatingThread>
  );
}

/**
 * Whether a mouse or trackpad is the main pointer. Pins only render in the
 * browser (inside Liveblocks' client-side loading boundary), so `window`
 * is always there.
 */
function hasMouse(): boolean {
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}
