import { useCallback, useEffect, useReducer } from "react";
import { viewReducer } from "../lib/viewReducer";
import { DEFAULT_VIEW, Point, Size, ZOOM_STEP } from "../lib/viewport";

/**
 * The user's view of the image (pan and zoom).
 * Per user and never shared through Liveblocks.
 *
 * `container` is the canvas size (null until measured); `image` is the
 * image's natural size. Both are needed to keep the pan within limits.
 */
export function useViewport(container: Size | null, image: Size) {
  const [view, dispatch] = useReducer(viewReducer, DEFAULT_VIEW);

  const panBy = useCallback(
    (dx: number, dy: number) => {
      if (!container) return;
      dispatch({ type: "panBy", dx, dy, container, image });
    },
    [container, image]
  );

  // Zoom by `factor`, keeping the image spot under `point` still.
  const zoomAt = useCallback(
    (factor: number, point: Point) => {
      if (!container) return;
      dispatch({ type: "zoomAt", factor, point, container, image });
    },
    [container, image]
  );

  // Buttons zoom around the centre of the canvas.
  const zoomIn = useCallback(() => {
    if (!container) return;
    zoomAt(ZOOM_STEP, { x: container.width / 2, y: container.height / 2 });
  }, [container, zoomAt]);

  const zoomOut = useCallback(() => {
    if (!container) return;
    zoomAt(1 / ZOOM_STEP, { x: container.width / 2, y: container.height / 2 });
  }, [container, zoomAt]);

  const fit = useCallback(() => dispatch({ type: "fit" }), []);

  // When the window resizes, the old pan may be out of range: pull it back.
  useEffect(() => {
    if (container) dispatch({ type: "clamp", container, image });
  }, [container, image]);

  return { view, panBy, zoomAt, zoomIn, zoomOut, fit };
}
