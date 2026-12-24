import { Spot } from "./anchor";
import { Point, Rect } from "./viewport";

/** One colour per person, picked by their connection (see cursorColor). */
export const CURSOR_COLORS: readonly string[] = [
  "#e5484d", // red
  "#f76b15", // orange
  "#c27c00", // amber (darkened, so white names on it are readable)
  "#30a46c", // green
  "#12a594", // teal
  "#0090ff", // blue
  "#6e56cf", // violet
  "#d6409f", // pink
];

/**
 * Where a screen point (e.g. the mouse) is on the image, as fractions of
 * its size — the same as a pin's spot, so it shows on the same part of the
 * image for everyone, whatever their screen size, zoom or pan.
 *
 * Unlike screenToImage, points next to the image are kept (fractions below
 * 0 or above 1), so a cursor on the background still shows next to the
 * image. Null if the image has no size.
 */
export function cursorSpot(point: Point, rect: Rect): Spot | null {
  if (rect.width <= 0 || rect.height <= 0) return null;
  return {
    x: (point.x - rect.x) / rect.width,
    y: (point.y - rect.y) / rect.height,
  };
}

/**
 * How far off the image a shared spot may be, in image sizes. A cursor on
 * the background is outside 0–1, but never this far (even zoomed out to
 * 25% on a wide screen); anything beyond is broken data.
 */
const MAX_IMAGES_AWAY = 10;

/**
 * Whether a spot shared by another person (their cursor, or where they're
 * writing a new comment) holds usable numbers. It comes from their
 * browser, so it's checked before drawing: numbers, and not absurdly far
 * from the image (a huge value would end up drawn at the top-left).
 */
export function isSharedSpot(value: unknown): value is Spot {
  if (typeof value !== "object" || value === null) return false;
  const { x, y } = value as Record<string, unknown>;
  return isNearImage(x) && isNearImage(y);
}

/** A colour for a connection: the same one every time, cycling the palette. */
export function cursorColor(connectionId: number): string {
  return CURSOR_COLORS[connectionId % CURSOR_COLORS.length];
}

function isNearImage(n: unknown): boolean {
  return (
    typeof n === "number" &&
    n >= -MAX_IMAGES_AWAY &&
    n <= 1 + MAX_IMAGES_AWAY // NaN fails both checks; Infinity the range
  );
}
