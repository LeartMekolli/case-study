import { PinchStep } from "./gesture";
import {
  clampPan,
  DEFAULT_VIEW,
  MAX_ZOOM,
  MIN_ZOOM,
  Point,
  Size,
  View,
} from "./viewport";

/**
 * Everything that can change the view. `container` and `image` (natural
 * size) are passed in so the reducer can enforce the pan limit.
 */
export type ViewAction =
  | { type: "panBy"; dx: number; dy: number; container: Size; image: Size }
  | { type: "clamp"; container: Size; image: Size }
  | {
      type: "zoomAt";
      factor: number; // e.g. 1.25 = zoom in 25%, 0.8 = zoom out
      point: Point; // the spot that stays still (canvas coordinates)
      container: Size;
      image: Size;
    }
  | {
      type: "pinch";
      start: View; // the view when the pinch started
      step: PinchStep; // measured from the fingers at the start (pinchStep)
      container: Size;
      image: Size;
    }
  | { type: "fit" };

/** Pure: current view + action → new view. The stored pan is always clamped. */
export function viewReducer(view: View, action: ViewAction): View {
  switch (action.type) {
    case "panBy":
      return clampPan(
        { ...view, panX: view.panX + action.dx, panY: view.panY + action.dy },
        action.container,
        action.image
      );

    case "clamp":
      // Used after a window resize: the old pan may now be out of range.
      return clampPan(view, action.container, action.image);

    case "zoomAt": {
      const zoom = Math.min(
        Math.max(view.zoom * action.factor, MIN_ZOOM),
        MAX_ZOOM
      );
      // How much the zoom actually changed (1 if we hit a limit).
      const k = zoom / view.zoom;
      const centerX = action.container.width / 2;
      const centerY = action.container.height / 2;

      // pan × k            → zoom around the screen centre
      // + (point − centre) × (1 − k) → slide back so the image spot under
      //                                 `point` stays where it was
      return clampPan(
        {
          zoom,
          panX: view.panX * k + (action.point.x - centerX) * (1 - k),
          panY: view.panY * k + (action.point.y - centerY) * (1 - k),
        },
        action.container,
        action.image
      );
    }

    case "pinch": {
      // Applied to the view at the pinch's start, not to the last move:
      // the result only depends on where the fingers are now. Step by step,
      // a zoom-in blocked at the limit and the zoom-out after it wouldn't
      // cancel out, and the image would wobble.
      // Move with the fingers, then zoom around the point between them.
      const { start, step, container, image } = action;
      const panned = {
        ...start,
        panX: start.panX + step.dx,
        panY: start.panY + step.dy,
      };
      return viewReducer(panned, {
        type: "zoomAt",
        factor: step.factor,
        point: step.center,
        container,
        image,
      });
    }

    case "fit":
      return DEFAULT_VIEW;
  }
}
