import { useThreads } from "@liveblocks/react/suspense";
import { useEffect } from "react";
import { usePressGuard } from "../hooks/usePressGuard";
import { imageToScreen } from "../lib/anchor";
import { choosePlacement } from "../lib/placement";
import { dropDeletedThread, Selection } from "../lib/selection";
import { useCanvas } from "./CanvasContext";
import { NewCommentPin } from "./NewCommentPin";
import { Pin } from "./Pin";

/**
 * The comments layer, on top of the image. Each thread's pin is drawn at
 * its spot on the image, converted to screen pixels with the current
 * rect, so pins follow every pan and zoom.
 *
 * The layer itself lets clicks through to the image (pointer-events: none
 * in CSS); only the pins catch them.
 */
export function CommentsCanvas() {
  const { threads } = useThreads();
  const { rect, area, selection, select, setCommentsReady } = useCanvas();
  const isPressing = usePressGuard();

  // Tell the canvas taps can open comments now (and not after unmount,
  // e.g. when the connection fails and the error message replaces us).
  useEffect(() => {
    setCommentsReady(true);
    return () => setCommentsReady(false);
  }, [setCommentsReady]);

  // If the open thread was deleted (by anyone), close it.
  const threadIds = threads.map((thread) => thread.id);
  const current = dropDeletedThread(selection, threadIds);
  useEffect(() => {
    if (current !== selection) select(null);
  }, [current, selection, select]);

  if (!rect || !area) return null; // canvas not measured yet

  // Liveblocks' popups report open/close requests here.
  // - open: a pin was clicked → open its thread (closing anything else).
  // - close during a press: the popup reacting to a pan, zoom or tap
  //   outside it → ignored; our tap rule decides what a tap closes.
  // - close otherwise (Esc) → close.
  const handleOpenChange = (target: Selection) => (open: boolean) => {
    if (open) select(target);
    else if (!isPressing()) select(null);
  };

  // Where the new-comment box's pin is, if one is open.
  const newPosition =
    selection?.kind === "new" ? imageToScreen(selection.spot, rect) : null;

  return (
    <div className="comments-layer">
      {threads.map((thread) => {
        const position = imageToScreen(thread.metadata, rect);
        return (
          <Pin
            key={thread.id}
            thread={thread}
            position={position}
            placement={choosePlacement(position, area)}
            open={selection?.kind === "thread" && selection.id === thread.id}
            onOpenChange={handleOpenChange({ kind: "thread", id: thread.id })}
          />
        );
      })}

      {newPosition && selection?.kind === "new" && (
        <NewCommentPin
          spot={selection.spot}
          position={newPosition}
          placement={choosePlacement(newPosition, area)}
          onOpenChange={handleOpenChange(selection)}
          // Sent: close the box; the new pin shows closed.
          onSubmit={() => select(null)}
        />
      )}
    </div>
  );
}
