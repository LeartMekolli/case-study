import { clampPan, Size, View } from "./viewport";

/**
 * Everything that can change the view. `container` and `image` (natural
 * size) are passed in so the reducer can enforce the pan limit.
 */
export type ViewAction =
  | { type: "panBy"; dx: number; dy: number; container: Size; image: Size }
  | { type: "clamp"; container: Size; image: Size };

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
  }
}
