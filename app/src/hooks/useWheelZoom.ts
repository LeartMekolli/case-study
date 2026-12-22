import { RefCallback, useCallback, useEffect, useRef } from "react";
import { getWheelZoomFactor } from "../lib/wheelZoom";
import { Point } from "../lib/viewport";

/**
 * Mouse wheel and trackpad pinch zoom, around the point under the cursor.
 *
 * Uses a native listener because React's onWheel is "passive": it can't
 * call preventDefault(), so the browser would also zoom/scroll the page.
 */
export function useWheelZoom<T extends HTMLElement>(
  onZoom: (factor: number, point: Point) => void
): RefCallback<T> {
  // Always call the latest onZoom without re-attaching the listener.
  const onZoomRef = useRef(onZoom);
  useEffect(() => {
    onZoomRef.current = onZoom;
  }, [onZoom]);

  return useCallback((element: T | null) => {
    if (!element) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault(); // no page scroll, no browser pinch-zoom
      const box = element.getBoundingClientRect();
      onZoomRef.current(getWheelZoomFactor(e), {
        x: e.clientX - box.left,
        y: e.clientY - box.top,
      });
    };

    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => element.removeEventListener("wheel", handleWheel);
  }, []);
}
