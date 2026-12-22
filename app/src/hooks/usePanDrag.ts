import { PointerEvent, useCallback, useRef, useState } from "react";

/** Elements where a press must keep its normal behaviour (never pans). */
const INTERACTIVE =
  "button, a, input, textarea, select, [contenteditable='true'], .lb-root";

/**
 * Turns pointer drags (mouse, finger, pen) into pan movements.
 * Knows nothing about the view: it just reports how far the pointer moved.
 *
 * Pointer capture (which keeps the drag going if the pointer leaves the
 * window) only starts once the pointer actually MOVES. A press-and-release
 * without movement stays a normal click, so buttons, the comment box and
 * (in task 4) click-to-comment keep working.
 */
export function usePanDrag(onPan: (dx: number, dy: number) => void) {
  // The pointer being tracked and its last position. A ref, not state:
  // it changes on every move and nothing needs to re-render because of it.
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const onPointerDown = useCallback((e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0) return; // first finger / left button only
    if ((e.target as Element).closest(INTERACTIVE)) return;
    pointer.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }, []);

  const onPointerMove = useCallback(
    (e: PointerEvent) => {
      const p = pointer.current;
      if (!p || p.id !== e.pointerId) return;

      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      if (dx === 0 && dy === 0) return;

      // First real movement: this is a drag, not a click.
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.setPointerCapture(e.pointerId);
        setIsDragging(true);
      }

      onPan(dx, dy);
      pointer.current = { id: p.id, x: e.clientX, y: e.clientY };
    },
    [onPan]
  );

  // Pointer released, or the browser cancelled it (e.g. a phone gesture).
  const endDrag = useCallback((e: PointerEvent) => {
    if (pointer.current?.id !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    pointer.current = null;
    setIsDragging(false);
  }, []);

  return {
    isDragging,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
    },
  };
}
