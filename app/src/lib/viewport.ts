export type Size = { width: number; height: number };

/** The user's view of the image. zoom 1 = image fitted to the screen. */
export type View = { zoom: number; panX: number; panY: number };

/** Where the image is drawn on screen, in pixels. */
export type Rect = { x: number; y: number; width: number; height: number };

/** Empty space (px) kept around the image when it is fitted to the screen. */
export const FIT_PADDING = 32;
/** The same on phones, where every pixel of width counts. */
export const PHONE_FIT_PADDING = 12;

/**
 * The fit padding: smaller on phones. "Phone" goes by the window's width,
 * not the canvas's (with the sidebar open the canvas is narrower), so
 * CanvasViewport decides it and passes the padding to every function below.
 */
export function fitPadding(phone: boolean): number {
  return phone ? PHONE_FIT_PADDING : FIT_PADDING;
}

export const DEFAULT_VIEW: View = { zoom: 1, panX: 0, panY: 0 };

/** A position on screen, relative to the canvas's top-left corner. */
export type Point = { x: number; y: number };

/** Zoom limits (1 = fitted) and how much one button click zooms. */
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 4;
export const ZOOM_STEP = 1.25;

/**
 * How much to scale the image so it fits inside the container, leaving
 * `padding` on every side (fitPadding: 32px, or 12px on phones). This
 * "fit" is what 100% zoom means: the user's zoom multiplies it, so
 * resizing the window changes the fit but keeps the user's zoom.
 *
 * Returns 0 when there is nothing to fit (empty image, or no room left
 * after padding), so callers never get NaN, Infinity or negative sizes.
 */
export function getFitScale(
  container: Size,
  image: Size,
  padding: number
): number {
  const availableWidth = container.width - 2 * padding;
  const availableHeight = container.height - 2 * padding;

  if (
    image.width <= 0 ||
    image.height <= 0 ||
    availableWidth <= 0 ||
    availableHeight <= 0
  ) {
    return 0;
  }

  // The tighter of the two directions decides, so the whole image fits.
  return Math.min(availableWidth / image.width, availableHeight / image.height);
}

/**
 * Where to draw the image on screen: fitted, scaled by the user's zoom,
 * centred in the container, then moved by the user's pan.
 */
export function getImageRect(
  container: Size,
  image: Size,
  view: View,
  padding: number
): Rect {
  const scale = getFitScale(container, image, padding) * view.zoom;
  const width = image.width * scale;
  const height = image.height * scale;

  return {
    x: (container.width - width) / 2 + view.panX,
    y: (container.height - height) / 2 + view.panY,
    width,
    height,
  };
}

/** Minimum part of the image (px) that must stay on screen while panning. */
export const MIN_VISIBLE = 80;

/**
 * Limits the pan so the image can't be dragged out of reach: at least
 * `minVisible` px of it stays on screen on each axis. If the drawn image is
 * smaller than that, the whole image stays visible instead.
 *
 * `padding` is the fit padding, as in getImageRect.
 */
export function clampPan(
  view: View,
  container: Size,
  image: Size,
  padding: number,
  minVisible: number = MIN_VISIBLE
): View {
  // Where the image would be with no pan (fitted, zoomed, centred).
  const base = getImageRect(
    container,
    image,
    { ...view, panX: 0, panY: 0 },
    padding
  );

  return {
    ...view,
    panX: clampAxis(view.panX, base.x, base.width, container.width, minVisible),
    panY: clampAxis(view.panY, base.y, base.height, container.height, minVisible),
  };
}

/**
 * One axis of clampPan. The image's edge (base + pan) may go from
 * `visible − size` (only `visible` px left showing at the start) to
 * `containerSize − visible` (only `visible` px left showing at the end).
 */
function clampAxis(
  pan: number,
  base: number,
  size: number,
  containerSize: number,
  minVisible: number
): number {
  const visible = Math.min(minVisible, size);
  const minPan = visible - size - base;
  const maxPan = containerSize - visible - base;
  return Math.min(Math.max(pan, minPan), maxPan);
}
