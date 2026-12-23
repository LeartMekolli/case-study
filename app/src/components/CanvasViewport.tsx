import { ReactNode, useCallback, useMemo, useState } from "react";
import { useElementSize } from "../hooks/useElementSize";
import { useImage } from "../hooks/useImage";
import { useMergedRef } from "../hooks/useMergedRef";
import { useCanvasGestures } from "../hooks/useCanvasGestures";
import { useViewport } from "../hooks/useViewport";
import { useWheelZoom } from "../hooks/useWheelZoom";
import { isOnImage } from "../lib/anchor";
import { nextSelection, Selection } from "../lib/selection";
import { getImageRect, Point, Size } from "../lib/viewport";
import { CanvasProvider } from "./CanvasContext";
import { ImageCanvas } from "./ImageCanvas";
import { ZoomControls } from "./ZoomControls";

/**
 * The canvas: owns its size, the user's view (pan/zoom), where the image
 * is drawn, and what is open (a thread or the new-comment box).
 *
 * Drags on the image (or a pin) pan it; a drag on the background does
 * nothing. The wheel, a trackpad pinch or a two-finger pinch on a touch
 * screen zooms it from anywhere, and a tap opens/closes
 * comments — including over the comments layer passed in as `children`,
 * which gets the rect and the selection through CanvasContext.
 */
export function CanvasViewport({
  image,
  children,
}: {
  image: { src: string; size: Size };
  children: ReactNode;
}) {
  const [containerRef, containerSize] = useElementSize<HTMLDivElement>();
  const { view, panBy, zoomAt, zoomIn, zoomOut, fit, startPinch, pinch } =
    useViewport(containerSize, image.size);
  const imageState = useImage(image.src);
  const [selection, select] = useState<Selection>(null);
  const [commentsReady, setCommentsReady] = useState(false);

  // Memoised so it (and the context below) only changes when the view or
  // the canvas size does, not on every render.
  const rect = useMemo(
    () => (containerSize ? getImageRect(containerSize, image.size, view) : null),
    [containerSize, image.size, view]
  );

  // Taps only add comments once the image has loaded and the comments
  // layer is on screen (rect null = no).
  const tapRect =
    imageState.status === "loaded" && commentsReady ? rect : null;
  const onTap = useCallback(
    (point: Point) => select((current) => nextSelection(current, point, tapRect)),
    [tapRect]
  );

  // A drag pans only if it starts on the image.
  const canPanFrom = useCallback(
    (point: Point) => isOnImage(point, rect),
    [rect]
  );

  const { isDragging, handlers } = useCanvasGestures(
    panBy,
    onTap,
    startPinch,
    pinch,
    canPanFrom
  );
  const wheelRef = useWheelZoom<HTMLDivElement>(zoomAt);
  const ref = useMergedRef(containerRef, wheelRef);

  const canvas = useMemo(
    () => ({
      rect,
      area: containerSize,
      selection,
      select,
      setCommentsReady,
      commentsReady,
      panBy,
    }),
    [rect, containerSize, selection, commentsReady, panBy]
  );

  return (
    <div
      ref={ref}
      className="canvas-viewport"
      data-dragging={isDragging || undefined}
      {...handlers}
    >
      <ImageCanvas image={imageState} rect={rect} />
      <CanvasProvider value={canvas}>{children}</CanvasProvider>
      {/* After the comments layer, so it sits on top. */}
      <ZoomControls
        zoom={view.zoom}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onFit={fit}
      />
    </div>
  );
}
