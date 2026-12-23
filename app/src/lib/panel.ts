import { PIN_SIZE } from "./placement";

/** Space kept between the pin and the panel's top edge. */
export const REVEAL_MARGIN = 16;

/**
 * How far to move the image up so the pin isn't hidden behind the panel.
 * Assumes the panel at its tallest (half the screen), so its top edge is
 * at `areaHeight / 2`. 0 if the pin is already clear of it.
 */
export function revealOffset(pinY: number, areaHeight: number): number {
  const panelTop = areaHeight / 2;
  const pinBottom = pinY + PIN_SIZE;
  return Math.max(0, pinBottom + REVEAL_MARGIN - panelTop);
}
