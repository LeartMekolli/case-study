import { useCallback, useEffect, useReducer } from "react";
import { viewReducer } from "../lib/viewReducer";
import { DEFAULT_VIEW, Size } from "../lib/viewport";

/**
 * The user's view of the image (pan, and zoom in task 3).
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

  // When the window resizes, the old pan may be out of range: pull it back.
  useEffect(() => {
    if (container) dispatch({ type: "clamp", container, image });
  }, [container, image]);

  return { view, panBy };
}
