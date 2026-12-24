import { useOthers } from "@liveblocks/react/suspense";
import { CommentPin } from "@liveblocks/react-ui";
import { imageToScreen } from "../lib/anchor";
import { isSharedSpot } from "../lib/presence";
import { useCanvas } from "./CanvasContext";

/**
 * Where other people are writing a new comment: a faded pin with their
 * avatar at the spot they clicked (their presence `writingAt`, a spot on
 * the image like a pin's), and "Name is writing…" under it. It goes when
 * they send or cancel. Only for show: it doesn't catch clicks.
 */
export function WritingPins() {
  const { rect } = useCanvas();
  const others = useOthers();

  if (!rect) return null; // canvas not measured yet

  return (
    <div className="comments-layer">
      {others.map(({ connectionId, id, info, presence }) => {
        // Comes from another browser: skip anything unusable.
        if (!isSharedSpot(presence.writingAt)) return null;
        const { x, y } = imageToScreen(presence.writingAt, rect);
        return (
          // Not a real pin yet: hidden from screen readers, and the pin is
          // kept out of the Tab order.
          <div
            key={connectionId}
            className="writing-pin"
            style={{ transform: `translate(${x}px, ${y}px)` }}
            aria-hidden
          >
            <CommentPin
              userId={id}
              corner="top-left"
              className="comment-pin"
              tabIndex={-1}
            />
            {/* Under the pin, clear of their cursor's name (whose tip is
                still on the pin's corner right after they click). */}
            <span className="writing-label">{info.name} is writing…</span>
          </div>
        );
      })}
    </div>
  );
}
