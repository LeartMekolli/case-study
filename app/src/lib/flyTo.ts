import { imageToScreen, Spot } from "./anchor";
import { clampPan, getImageRect, Point, Size, View } from "./viewport";

/**
 * The view that shows `spot` (a pin's place on the image) at the screen
 * point `target`, keeping the current zoom: find where the spot is now,
 * and pan by the distance from there to the target. Clamped like every
 * view, so a pin near the image's edge may stop short of the target.
 * `padding` is the fit padding, as in getImageRect.
 */
export function viewShowing(
  spot: Spot,
  target: Point,
  view: View,
  container: Size,
  image: Size,
  padding: number
): View {
  const now = imageToScreen(spot, getImageRect(container, image, view, padding));
  return clampPan(
    {
      ...view,
      panX: view.panX + (target.x - now.x),
      panY: view.panY + (target.y - now.y),
    },
    container,
    image,
    padding
  );
}

/**
 * Where on the canvas to bring a pin: the middle. On phones the comment
 * panel covers up to the bottom half (see revealOffset), so the middle of
 * the top half instead.
 */
export function flyTarget(area: Size, phone: boolean): Point {
  return {
    x: area.width / 2,
    y: phone ? area.height / 4 : area.height / 2,
  };
}
