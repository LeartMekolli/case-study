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

/**
 * How two fingers moved between two moments (the hook passes the pinch's
 * start and now):
 * - factor: how much to zoom (fingers twice as far apart → 2)
 * - center: where to zoom around (the point between the fingers now)
 * - dx, dy: how far to pan (how far that point moved)
 * So the spot between the fingers stays under them, as on any phone map.
 */
export type PinchStep = {
  factor: number;
  center: Point;
  dx: number;
  dy: number;
};

/** The pinch between the two fingers' positions `before` and `after`. */
export function pinchStep(
  before: [Point, Point],
  after: [Point, Point]
): PinchStep {
  const distanceBefore = distance(before);
  const midBefore = midpoint(before);
  const midAfter = midpoint(after);

  return {
    // Fingers that started on the same spot have no distance to compare.
    factor: distanceBefore === 0 ? 1 : distance(after) / distanceBefore,
    center: midAfter,
    dx: midAfter.x - midBefore.x,
    dy: midAfter.y - midBefore.y,
  };
}

function distance([a, b]: [Point, Point]): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function midpoint([a, b]: [Point, Point]): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
