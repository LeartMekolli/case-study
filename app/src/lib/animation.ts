import { View } from "./viewport";

/** How long a glide (zoom buttons, fly-to) takes, in ms. */
export const GLIDE_MS = 250;

/**
 * Easing for a glide: t (0–1, time gone by) → how far along (0–1).
 * Fast at first, slowing down at the end, so it feels like it lands.
 */
export function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

/**
 * The view partway through a glide: zoom and pan each move in a straight
 * line from `from` (t = 0) to `to` (t = 1).
 *
 * Moving them together keeps a button zoom centred all the way: a zoom
 * around the centre multiplies the pan by the same factor as the zoom, so
 * pan ÷ zoom is the same at the start and the end, and therefore at every
 * step in between too.
 */
export function viewBetween(from: View, to: View, t: number): View {
  return {
    zoom: lerp(from.zoom, to.zoom, t),
    panX: lerp(from.panX, to.panX, t),
    panY: lerp(from.panY, to.panY, t),
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
