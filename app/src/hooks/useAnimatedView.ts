import { useCallback, useEffect, useRef } from "react";
import { easeOutCubic, GLIDE_MS, viewBetween } from "../lib/animation";
import { View } from "../lib/viewport";

/**
 * Glides the view from one place to another over GLIDE_MS, one frame at a
 * time (requestAnimationFrame). Every frame goes through `apply` (the view
 * reducer), so pins, which are drawn from the view, follow every frame,
 * and the pan limits apply all the way.
 *
 * - glide(from, to): start a glide; a new one replaces the running one.
 *   With "reduce motion" switched on in the system, it jumps to `to`.
 * - stop(): stop where it is (a drag, wheel or pinch takes over).
 * - heading(): where the running glide is heading (null if none), so a
 *   second button press can carry on from there.
 */
export function useAnimatedView(apply: (view: View) => void) {
  const frame = useRef<number | null>(null);
  // Where the running glide ends (null: no glide running).
  const goingTo = useRef<View | null>(null);

  // The latest `apply`, read by the running frames (it changes when the
  // canvas resizes, and a glide shouldn't use an old canvas size).
  const applyRef = useRef(apply);
  useEffect(() => {
    applyRef.current = apply;
  }, [apply]);

  const stop = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    goingTo.current = null;
  }, []);

  const glide = useCallback(
    (from: View, to: View) => {
      stop();
      if (prefersReducedMotion()) {
        applyRef.current(to);
        return;
      }

      goingTo.current = to;
      const start = performance.now();
      const step = (now: number) => {
        // 0 → 1 over GLIDE_MS (a frame's time can be a hair before `start`).
        const t = Math.min(Math.max((now - start) / GLIDE_MS, 0), 1);
        applyRef.current(viewBetween(from, to, easeOutCubic(t)));
        if (t < 1) {
          frame.current = requestAnimationFrame(step);
        } else {
          frame.current = null;
          goingTo.current = null;
        }
      };
      frame.current = requestAnimationFrame(step);
    },
    [stop]
  );

  const heading = useCallback(() => goingTo.current, []);

  // Don't keep running after the canvas is gone.
  useEffect(() => stop, [stop]);

  return { glide, stop, heading };
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
