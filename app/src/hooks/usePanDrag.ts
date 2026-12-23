import { DragEvent, PointerEvent, useCallback, useRef, useState } from "react";
import { exceedsTapThreshold } from "../lib/gesture";
import { Point } from "../lib/viewport";

/**
 * Elements where a press must keep its normal behaviour (never pans or
 * taps). Includes the whole zoom bar and the phone comment panel, so a tap
 * on their labels or gaps doesn't reach the image underneath. (The panel is
 * portalled out of the canvas, but React events still bubble up to it.)
 */
const INTERACTIVE =
  "button, a, input, textarea, select, [contenteditable='true'], .lb-root, .zoom-controls, .comment-panel";

/** Comment pins: Liveblocks buttons, but a drag starting on one still pans. */
const PIN = ".lb-comment-pin";

/** The pointer being tracked, from press to release. */
type TrackedPointer = {
  id: number;
  start: Point; // where it was pressed
  last: Point; // where it was at the last move
  dragging: boolean; // moved past the tap threshold
  fromPin: boolean; // pressed on a comment pin
};

/**
 * Turns pointer presses (mouse, finger, pen) into either a pan or a tap.
 * Knows nothing about the view: it reports how far the pointer moved, or
 * where it was tapped (in canvas coordinates).
 *
 * - Moving more than TAP_THRESHOLD (5px) from the press → a pan.
 * - Releasing before that → a tap (shaky fingers still count as taps).
 * - Pointer capture (which keeps a drag going if the pointer leaves the
 *   window) only starts once it's a pan, so plain clicks on buttons and
 *   the comment box keep working.
 * - A press on a comment pin can pan, but a tap on it is left to the pin
 *   itself (it opens its thread), so it's not reported here.
 */
export function usePanDrag(
  onPan: (dx: number, dy: number) => void,
  onTap: (point: Point) => void
) {
  // A ref, not state: it changes on every move and nothing needs to
  // re-render because of it.
  const pointer = useRef<TrackedPointer | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const onPointerDown = useCallback((e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0) return; // first finger / left button only
    const target = e.target as Element;
    const fromPin = target.closest(PIN) !== null;
    if (!fromPin && target.closest(INTERACTIVE)) return;

    const point = { x: e.clientX, y: e.clientY };
    pointer.current = {
      id: e.pointerId,
      start: point,
      last: point,
      dragging: false,
      fromPin,
    };
  }, []);

  const onPointerMove = useCallback(
    (e: PointerEvent) => {
      const p = pointer.current;
      if (!p || p.id !== e.pointerId) return;
      const current = { x: e.clientX, y: e.clientY };

      if (!p.dragging) {
        // Still within the tap threshold: not a pan (yet).
        if (!exceedsTapThreshold(p.start, current)) return;

        // It's a pan now.
        e.currentTarget.setPointerCapture(e.pointerId);
        setIsDragging(true);
        p.dragging = true;
      }

      // `last` starts at the press, so the first pan includes the
      // threshold distance and the image doesn't lag behind the pointer.
      onPan(current.x - p.last.x, current.y - p.last.y);
      p.last = current;
    },
    [onPan]
  );

  // Ends the press. Returns what was tracked, so pointerup can decide on a tap.
  const endPress = useCallback((e: PointerEvent) => {
    const p = pointer.current;
    if (!p || p.id !== e.pointerId) return null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    pointer.current = null;
    setIsDragging(false);
    return p;
  }, []);

  const onPointerUp = useCallback(
    (e: PointerEvent) => {
      const p = endPress(e);
      if (!p || p.dragging || p.fromPin) return;

      // A tap: report it relative to the canvas's top-left corner.
      const box = e.currentTarget.getBoundingClientRect();
      onTap({ x: e.clientX - box.left, y: e.clientY - box.top });
    },
    [endPress, onTap]
  );

  // The browser cancelled the press (e.g. a phone gesture): no tap.
  const onPointerCancel = useCallback(
    (e: PointerEvent) => {
      endPress(e);
    },
    [endPress]
  );

  // Stop the browser's own drag-and-drop of images (e.g. the avatar inside
  // a pin): it would cancel the pointer and end our pan after one step.
  const onDragStart = useCallback((e: DragEvent) => e.preventDefault(), []);

  return {
    isDragging,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onDragStart,
    },
  };
}
