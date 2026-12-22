import { Point } from "./viewport";

/**
 * How far (px) the pointer may move between press and release and still
 * count as a tap. Gives shaky fingers some room before it becomes a pan.
 */
export const TAP_THRESHOLD = 5;

/** True once the pointer has moved further than the threshold from the press. */
export function exceedsTapThreshold(
  start: Point,
  current: Point,
  threshold: number = TAP_THRESHOLD
): boolean {
  return Math.hypot(current.x - start.x, current.y - start.y) > threshold;
}
