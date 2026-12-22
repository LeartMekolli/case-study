/** Some mice report scrolling in lines instead of pixels (deltaMode 1). */
const PIXELS_PER_LINE = 16;

/** Zoom speed per scrolled pixel: mouse wheel vs. trackpad pinch. */
const WHEEL_SENSITIVITY = 0.002;
const PINCH_SENSITIVITY = 0.01;

/**
 * How much one wheel event should zoom: >1 zooms in, <1 zooms out.
 *
 * Trackpad pinch arrives as a wheel event with ctrlKey = true and small
 * deltas, so it gets a higher sensitivity. Math.exp makes zooming in and
 * then out by the same scroll amount land back at the same zoom.
 */
export function getWheelZoomFactor(e: {
  deltaY: number;
  deltaMode: number;
  ctrlKey: boolean;
}): number {
  const pixels = e.deltaMode === 1 ? e.deltaY * PIXELS_PER_LINE : e.deltaY;
  const sensitivity = e.ctrlKey ? PINCH_SENSITIVITY : WHEEL_SENSITIVITY;
  // Scrolling up gives a negative deltaY → zoom in.
  return Math.exp(-pixels * sensitivity);
}
