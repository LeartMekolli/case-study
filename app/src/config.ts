import canvasImage from "./assets/canvas-image.png";
import { Size } from "./lib/viewport";

/**
 * The image users comment on. Importing it lets Next.js read its real
 * width/height at build time, so we can lay out the canvas (and later
 * the pins) without waiting for the image to download.
 */
export const CANVAS_IMAGE: { src: string; size: Size } = {
  src: canvasImage.src,
  size: { width: canvasImage.width, height: canvasImage.height },
};
