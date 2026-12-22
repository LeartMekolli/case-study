import { useCallback, useEffect, useRef } from "react";

/**
 * Tells whether a press (mouse, finger, pen) is in progress anywhere on
 * the page.
 *
 * Why: Liveblocks' popups (a thread or the comment box) try to close
 * themselves on any press outside them. We want only a tap to close them
 * (our own tap rule does that), so panning and zooming keep them open.
 * CommentsCanvas uses this to ignore those "close" requests during a press.
 *
 * The popups react on `pointerdown` (mouse) or on the `click` that follows
 * `pointerup` (touch; on phones that click can arrive a little later). So
 * the guard goes up on `pointerdown` and comes down one tick after the
 * `click` has passed — or 500ms after `pointerup` if no click comes (e.g.
 * after a drag). Capture phase, so we see each event before the popups do.
 */
export function usePressGuard(): () => boolean {
  const pressing = useRef(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    const lowerAfter = (ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        pressing.current = false;
      }, ms);
    };

    const onDown = () => {
      clearTimeout(timer);
      pressing.current = true;
    };
    const onUp = () => lowerAfter(500); // fallback if no click follows
    const onClick = () => lowerAfter(0); // after the popups have seen it

    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("pointerup", onUp, true);
    document.addEventListener("pointercancel", onUp, true);
    document.addEventListener("click", onClick, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("pointerup", onUp, true);
      document.removeEventListener("pointercancel", onUp, true);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  return useCallback(() => pressing.current, []);
}
