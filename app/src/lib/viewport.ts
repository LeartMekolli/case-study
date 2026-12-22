export type Size = { width: number; height: number };

/** The user's view of the image. zoom 1 = image fitted to the screen. */
export type View = { zoom: number; panX: number; panY: number };

/** Where the image is drawn on screen, in pixels. */
export type Rect = { x: number; y: number; width: number; height: number };

/** Empty space (px) kept around the image when it is fitted to the screen. */
export const FIT_PADDING = 32;

export const DEFAULT_VIEW: View = { zoom: 1, panX: 0, panY: 0 };

/**
 * How much to scale the image so it fits inside the container, leaving
 * `padding` on every side. This "fit" is what 100% zoom means: the user's
 * zoom multiplies it, so resizing the window changes the fit but keeps
 * the user's zoom.
 *
 * Returns 0 when there is nothing to fit (empty image, or no room left
 * after padding), so callers never get NaN, Infinity or negative sizes.
 */
export function getFitScale(
  container: Size,
  image: Size,
  padding: number = FIT_PADDING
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
  view: View = DEFAULT_VIEW,
  padding: number = FIT_PADDING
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
