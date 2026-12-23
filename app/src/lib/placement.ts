import { Point, Size } from "./viewport";

/**
 * Which way a thread (or the new-comment box) opens from its pin, in the
 * terms Liveblocks' popups understand:
 * - side "right": to the right of the pin; "left": to the left.
 * - align "start": top lined up with the pin, grows down;
 *   "end": bottom lined up with the pin, grows up.
 */
export type Placement = { side: "left" | "right"; align: "start" | "end" };

// Fixed sizes, so the direction never changes while a thread grows.
export const POPUP_WIDTH = 350; // Liveblocks' thread and composer width
export const POPUP_MAX_HEIGHT = 400; // capped in globals.css
export const PIN_SIZE = 32; // Liveblocks' CommentPin
export const POPUP_GAP = 6; // Liveblocks' gap between pin and popup
export const EDGE_MARGIN = 10; // keep this far from the edge (same as Liveblocks)

/**
 * Open right and down, unless the popup wouldn't fit before the edge of
 * the visible canvas; then flip. If neither way fits, take the way with
 * more room. `pin` is the pin's top-left corner in canvas pixels.
 */
export function choosePlacement(pin: Point, area: Size): Placement {
  return {
    side: chooseSide(pin.x, area.width),
    align: chooseAlign(pin.y, area.height),
  };
}

function chooseSide(pinX: number, width: number): Placement["side"] {
  const roomRight = width - (pinX + PIN_SIZE);
  const roomLeft = pinX;
  const needed = POPUP_GAP + POPUP_WIDTH + EDGE_MARGIN;

  if (roomRight >= needed) return "right";
  if (roomLeft >= needed) return "left";
  return roomLeft > roomRight ? "left" : "right";
}

function chooseAlign(pinY: number, height: number): Placement["align"] {
  // Growing down starts at the pin's top; growing up starts at its bottom.
  const roomDown = height - pinY;
  const roomUp = pinY + PIN_SIZE;
  const needed = POPUP_MAX_HEIGHT + EDGE_MARGIN;

  if (roomDown >= needed) return "start";
  if (roomUp >= needed) return "end";
  return roomUp > roomDown ? "end" : "start";
}
