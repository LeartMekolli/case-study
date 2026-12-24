import { useOthers } from "@liveblocks/react/suspense";
import { imageToScreen } from "../lib/anchor";
import { cursorColor, isSharedSpot } from "../lib/presence";
import { useShareCursor } from "../hooks/useShareCursor";
import { useCanvas } from "./CanvasContext";

/**
 * Other people's mouse cursors, live, each with a colour and their name
 * (hidden while they write a new comment, see below).
 * Their position is a spot on the image (like a pin), drawn with
 * imageToScreen, so it follows this screen's pan and zoom.
 *
 * Also shares this person's own cursor (useShareCursor).
 */
export function LiveCursors() {
  const { rect, canvasElement } = useCanvas();
  const others = useOthers();
  useShareCursor(canvasElement, rect);

  if (!rect) return null; // canvas not measured yet

  return (
    <div className="live-cursors">
      {others.map(({ connectionId, presence, info }) => {
        // Comes from another browser: skip anything unusable.
        if (!isSharedSpot(presence.cursor)) return null;
        // While they write a new comment, their pin and "is writing…"
        // (WritingPins) show where they are; their cursor, still on the
        // pin's corner, would only cover it.
        if (presence.writingAt) return null;
        const { x, y } = imageToScreen(presence.cursor, rect);
        const color = cursorColor(connectionId);
        return (
          <div
            key={connectionId}
            className="live-cursor"
            style={{ transform: `translate(${x}px, ${y}px)` }}
          >
            {/* An arrow whose tip (top-left) is the cursor's position. */}
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
              <path
                d="M1 1 L1 15 L5 11 L8 17 L10.5 16 L7.5 10 L13 10 Z"
                fill={color}
                stroke="#fff"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
            <span className="live-cursor-name" style={{ background: color }}>
              {info.name}
            </span>
          </div>
        );
      })}
    </div>
  );
}
