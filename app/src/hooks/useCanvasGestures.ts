import { DragEvent, PointerEvent, useCallback, useRef, useState } from "react";
import { exceedsTapThreshold, PinchStep, pinchStep } from "../lib/gesture";
import { Point } from "../lib/viewport";

/**
 * Elements where a press must keep its normal behaviour (never pans or
 * taps). Includes the whole zoom bar, the top bar (avatars) and the phone
 * comment panel, so a tap on their labels or gaps doesn't reach the image
 * underneath. (The panel is
 * portalled out of the canvas, but React events still bubble up to it.)
 */
const INTERACTIVE =
  "button, a, input, textarea, select, [contenteditable='true'], .lb-root, .zoom-controls, .comment-panel, .top-bar";

/** Comment pins: Liveblocks buttons, but a drag starting on one still pans. */
const PIN = ".lb-comment-pin";

/** The pointer being tracked, from press to release. */
type TrackedPointer = {
  id: number;
  start: Point; // where it was pressed
  last: Point; // where it was at the last move
  dragging: boolean; // moved past the tap threshold
  fromPin: boolean; // pressed on a comment pin
  canPan: boolean; // pressed on the image or a pin, so a drag pans
};

/**
 * Decides what a press on the canvas means: a tap, a pan or a pinch.
 * Knows nothing about the view: it reports how far to pan, the pinch so
 * far, or where it was tapped (all in canvas coordinates).
 *
 * - Moving more than TAP_THRESHOLD (5px) from the press → a pan, but only
 *   if the press was on the image or a pin (`canPanFrom`). A drag that
 *   starts on the background does nothing (not a pan, not a tap).
 * - Releasing before that → a tap (shaky fingers still count as taps).
 * - Two fingers (touch screens) → a pinch: `onPinchStart` when the second
 *   finger lands, then `onPinch` with the change since then (zoom around
 *   the point between the fingers, pan as that point moves). It lasts
 *   until every finger is up, so a pinch never ends in a tap or a jump
 *   from the finger left behind.
 * - Pointer capture (which keeps a drag going if the pointer leaves the
 *   window) only starts once it's a pan, so plain clicks on buttons and
 *   the comment box keep working.
 * - A press on a comment pin can pan, but a tap on it is left to the pin
 *   itself (it opens its thread), so it's not reported here.
 */
export function useCanvasGestures(
  onPan: (dx: number, dy: number) => void,
  onTap: (point: Point) => void,
  onPinchStart: () => void,
  onPinch: (step: PinchStep) => void,
  canPanFrom: (point: Point) => boolean
) {
  // Refs, not state: they change on every move and nothing needs to
  // re-render because of them.
  const pointer = useRef<TrackedPointer | null>(null);
  // Fingers on the canvas (touch only): pointer id → where it is now.
  const touches = useRef(new Map<number, Point>());
  // Where the two fingers were when the pinch started; null when not
  // pinching. Set from the second finger down until every finger is up.
  const pinchFrom = useRef<[Point, Point] | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const onPointerDown = useCallback(
    (e: PointerEvent) => {
      const target = e.target as Element;
      const fromPin = target.closest(PIN) !== null;
      if (!fromPin && target.closest(INTERACTIVE)) return;
      const point = { x: e.clientX, y: e.clientY };

      if (e.pointerType === "touch") {
        // The first finger of a new touch: forget any finger we never saw
        // lifted, so it can't turn this press into a pinch.
        if (e.isPrimary) {
          touches.current.clear();
          pinchFrom.current = null;
        }
        touches.current.set(e.pointerId, point);

        if (touches.current.size === 2) {
          // A second finger: it's a pinch now. The first finger's press is
          // dropped, so lifting it is never a tap.
          pinchFrom.current = firstTwo(touches.current);
          pointer.current = null;
          setIsDragging(false);
          onPinchStart();
        }
      }
      if (pinchFrom.current) return;

      if (!e.isPrimary || e.button !== 0) return; // first finger / left button only
      // canPanFrom takes canvas coordinates, like taps.
      const box = e.currentTarget.getBoundingClientRect();
      pointer.current = {
        id: e.pointerId,
        start: point,
        last: point,
        dragging: false,
        fromPin,
        canPan:
          fromPin ||
          canPanFrom({ x: point.x - box.left, y: point.y - box.top }),
      };
    },
    [onPinchStart, canPanFrom]
  );

  const onPointerMove = useCallback(
    (e: PointerEvent) => {
      const current = { x: e.clientX, y: e.clientY };

      if (touches.current.has(e.pointerId)) {
        touches.current.set(e.pointerId, current);

        if (pinchFrom.current) {
          const now = firstTwo(touches.current);
          // Only one finger left (the other was lifted): wait for it to go too.
          if (!now) return;

          // The change since the pinch started, around a point in canvas
          // coordinates.
          const step = pinchStep(pinchFrom.current, now);
          const box = e.currentTarget.getBoundingClientRect();
          onPinch({
            ...step,
            center: { x: step.center.x - box.left, y: step.center.y - box.top },
          });
          return;
        }
      }

      const p = pointer.current;
      if (!p || p.id !== e.pointerId) return;

      if (!p.dragging) {
        // Still within the tap threshold: not a pan (yet).
        if (!exceedsTapThreshold(p.start, current)) return;

        // A drag from the background: forget the press, so it neither pans
        // nor ends in a tap.
        if (!p.canPan) {
          pointer.current = null;
          return;
        }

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
    [onPan, onPinch]
  );

  // Ends the press. Returns what was tracked, so pointerup can decide on a tap.
  const endPress = useCallback((e: PointerEvent) => {
    touches.current.delete(e.pointerId);
    if (touches.current.size === 0) pinchFrom.current = null;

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

/** The first two fingers' positions, or null if fewer than two are down. */
function firstTwo(touches: Map<number, Point>): [Point, Point] | null {
  const [a, b] = Array.from(touches.values());
  return a && b ? [a, b] : null;
}
