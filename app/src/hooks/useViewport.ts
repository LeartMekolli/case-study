import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
} from "react";
import { Spot } from "../lib/anchor";
import { viewShowing } from "../lib/flyTo";
import { PinchStep } from "../lib/gesture";
import { viewReducer } from "../lib/viewReducer";
import { DEFAULT_VIEW, Point, Size, View, ZOOM_STEP } from "../lib/viewport";
import { useAnimatedView } from "./useAnimatedView";

/**
 * The user's view of the image (pan and zoom).
 * Per user and never shared through Liveblocks.
 *
 * `container` is the canvas size (null until measured); `image` is the
 * image's natural size; `padding` is the fit padding (smaller on phones).
 * All three are needed to keep the pan within limits.
 *
 * The zoom buttons glide (useAnimatedView); drags, the wheel and pinches
 * follow the pointer directly, and stop any glide first, so the image
 * never jumps back to where a glide was going.
 */
export function useViewport(
  container: Size | null,
  image: Size,
  padding: number
) {
  const [view, dispatch] = useReducer(viewReducer, DEFAULT_VIEW);

  // One frame of a glide: through the reducer, so the pan limits apply.
  const apply = useCallback(
    (next: View) => {
      if (!container) return;
      dispatch({ type: "set", view: next, container, image, padding });
    },
    [container, image, padding]
  );
  const { glide, stop, heading } = useAnimatedView(apply);

  const panBy = useCallback(
    (dx: number, dy: number) => {
      if (!container) return;
      stop();
      dispatch({ type: "panBy", dx, dy, container, image, padding });
    },
    [container, image, padding, stop]
  );

  // Zoom by `factor`, keeping the image spot under `point` still.
  const zoomAt = useCallback(
    (factor: number, point: Point) => {
      if (!container) return;
      stop();
      dispatch({ type: "zoomAt", factor, point, container, image, padding });
    },
    [container, image, padding, stop]
  );

  // Buttons glide to one step in or out, around the centre of the canvas.
  // A press during a glide steps on from where that glide is heading, so
  // three quick clicks are three steps.
  const zoomStep = useCallback(
    (factor: number) => {
      if (!container) return;
      const center = { x: container.width / 2, y: container.height / 2 };
      const to = viewReducer(heading() ?? view, {
        type: "zoomAt",
        factor,
        point: center,
        container,
        image,
        padding,
      });
      glide(view, to);
    },
    [container, image, padding, view, glide, heading]
  );
  const zoomIn = useCallback(() => zoomStep(ZOOM_STEP), [zoomStep]);
  const zoomOut = useCallback(() => zoomStep(1 / ZOOM_STEP), [zoomStep]);

  const fit = useCallback(() => glide(view, DEFAULT_VIEW), [view, glide]);

  // The latest view, read by flyTo below. Reading it from here (instead of
  // depending on `view`) keeps flyTo the same function while the image
  // moves, so the comments list, which uses it, doesn't redraw on every
  // frame of a pan or glide.
  const viewRef = useRef(view);
  useLayoutEffect(() => {
    viewRef.current = view;
  }, [view]);

  // Glide a spot on the image (a pin) to `point` on the canvas, keeping
  // the zoom (the comments list uses it to bring a thread into view). If a
  // zoom glide is running, at the zoom it's heading to.
  const flyTo = useCallback(
    (spot: Spot, point: Point) => {
      if (!container) return;
      const from = viewRef.current;
      const base = heading() ?? from;
      glide(from, viewShowing(spot, point, base, container, image, padding));
    },
    [container, image, padding, glide, heading]
  );

  // Two-finger pinch. The view at its start is remembered, and every move
  // is applied to that (see the "pinch" action), so it never drifts.
  const pinchStartView = useRef<View>(view);
  const startPinch = useCallback(() => {
    stop();
    pinchStartView.current = view;
  }, [view, stop]);
  const pinch = useCallback(
    (step: PinchStep) => {
      if (!container) return;
      stop();
      const start = pinchStartView.current;
      dispatch({ type: "pinch", start, step, container, image, padding });
    },
    [container, image, padding, stop]
  );

  // When the window resizes (or the padding changes), the old pan may be
  // out of range: pull it back.
  useEffect(() => {
    if (container) dispatch({ type: "clamp", container, image, padding });
  }, [container, image, padding]);

  return {
    view,
    panBy,
    zoomAt,
    zoomIn,
    zoomOut,
    fit,
    flyTo,
    startPinch,
    pinch,
  };
}
