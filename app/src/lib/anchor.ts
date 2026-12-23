import { Point, Rect } from "./viewport";

/**
 * A spot on the image, as fractions of its size: 0 = left/top edge,
 * 1 = right/bottom edge. This is what we store for each comment, so it
 * doesn't depend on anyone's screen size, zoom or pan.
 */
export type Spot = { x: number; y: number };

/** Where a spot on the image is on screen, given where the image is drawn. */
export function imageToScreen(spot: Spot, rect: Rect): Point {
  return {
    x: rect.x + spot.x * rect.width,
    y: rect.y + spot.y * rect.height,
  };
}

/**
 * The reverse: which spot on the image a screen point (e.g. a click) is on.
 * Returns null if the point is outside the image, or the image has no size.
 */
export function screenToImage(point: Point, rect: Rect): Spot | null {
  if (rect.width <= 0 || rect.height <= 0) return null;

  const x = (point.x - rect.x) / rect.width;
  const y = (point.y - rect.y) / rect.height;

  if (x < 0 || x > 1 || y < 0 || y > 1) return null;
  return { x, y };
}

/**
 * Whether a screen point is on the drawn image (edges included), e.g. to
 * decide if a drag may pan. False while the image isn't drawn (rect null).
 */
export function isOnImage(point: Point, rect: Rect | null): boolean {
  return rect !== null && screenToImage(point, rect) !== null;
}

/**
 * Whether saved thread metadata is a usable spot: x and y are numbers
 * from 0 to 1. Guards against broken or foreign data, so a pin is never
 * drawn in a wrong place.
 */
export function isValidSpot(value: unknown): value is Spot {
  if (typeof value !== "object" || value === null) return false;
  const { x, y } = value as Record<string, unknown>;
  return isFraction(x) && isFraction(y);
}

function isFraction(n: unknown): boolean {
  return typeof n === "number" && n >= 0 && n <= 1; // NaN fails both checks
}
