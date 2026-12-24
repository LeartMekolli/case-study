import { useUpdateMyPresence } from "@liveblocks/react/suspense";
import { useEffect, useRef } from "react";
import { cursorSpot } from "../lib/presence";
import { Point, Rect } from "../lib/viewport";

/**
 * Shares this person's mouse position with everyone in the room, as a spot
 * on the image (fractions, like pins), so it lands on the same part of the
 * image on their screens whatever their size, zoom or pan.
 *
 * Listens to mouse moves on the whole window (not through React, so moves
 * don't re-render anything here) and shares the point while it is inside
 * the canvas's box, also when it's over a thread popup (those are drawn
 * outside the canvas element, in <body>). Outside the box (e.g. over the
 * sidebar), leaving the window, or switching to another tab or app clears
 * the cursor. Touch is ignored: a finger has no cursor to show.
 */
export function useShareCursor(element: HTMLElement | null, rect: Rect | null) {
  const updateMyPresence = useUpdateMyPresence();

  // Where the mouse is on the canvas (null: not on it). Kept so the spot
  // can be re-sent when the image moves under a still mouse (zoom buttons,
  // window resize, or a drag, whose pan lands just after the mouse move).
  const lastPoint = useRef<Point | null>(null);
  // The latest rect, read by the listeners, so they aren't re-attached on
  // every pan or zoom.
  const rectRef = useRef(rect);

  useEffect(() => {
    rectRef.current = rect;
    if (lastPoint.current && rect) {
      updateMyPresence({ cursor: cursorSpot(lastPoint.current, rect) });
    }
  }, [rect, updateMyPresence]);

  useEffect(() => {
    if (!element) return;

    const clear = () => {
      if (lastPoint.current === null) return; // already cleared
      lastPoint.current = null;
      updateMyPresence({ cursor: null });
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      // The image's rect is in canvas coordinates, so the pointer is too.
      const box = element.getBoundingClientRect();
      const x = e.clientX - box.left;
      const y = e.clientY - box.top;
      if (x < 0 || y < 0 || x > box.width || y > box.height) return clear();
      lastPoint.current = { x, y };
      const rect = rectRef.current;
      if (rect) updateMyPresence({ cursor: cursorSpot(lastPoint.current, rect) });
    };
    // Leaving the window: the pointer goes out to nothing (no relatedTarget).
    const onOut = (e: PointerEvent) => {
      if (e.relatedTarget === null) clear();
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerout", onOut);
    // Switching tab or app fires no pointer event: clear it here too.
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerout", onOut);
      window.removeEventListener("blur", clear);
      clear();
    };
  }, [element, updateMyPresence]);
}
