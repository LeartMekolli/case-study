import { ReactNode } from "react";
import { useElementSize } from "../hooks/useElementSize";
import { useMergedRef } from "../hooks/useMergedRef";
import { usePanDrag } from "../hooks/usePanDrag";
import { useViewport } from "../hooks/useViewport";
import { useWheelZoom } from "../hooks/useWheelZoom";
import { getImageRect, Size } from "../lib/viewport";
import { ImageCanvas } from "./ImageCanvas";
import { ZoomControls } from "./ZoomControls";

/**
 * The canvas: owns its size, the user's view (pan/zoom) and where the
 * image is drawn. Drags anywhere on it pan the image, and the wheel or a
 * trackpad pinch zooms it — including over the comments layer passed in
 * as `children`.
 */
export function CanvasViewport({
  image,
  children,
}: {
  image: { src: string; size: Size };
  children: ReactNode;
}) {
  const [containerRef, containerSize] = useElementSize<HTMLDivElement>();
  const { view, panBy, zoomAt, zoomIn, zoomOut, fit } = useViewport(
    containerSize,
    image.size
  );
  const { isDragging, handlers } = usePanDrag(panBy);
  const wheelRef = useWheelZoom<HTMLDivElement>(zoomAt);
  const ref = useMergedRef(containerRef, wheelRef);

  const rect = containerSize
    ? getImageRect(containerSize, image.size, view)
    : null;

  return (
    <div
      ref={ref}
      className="canvas-viewport"
      data-dragging={isDragging || undefined}
      {...handlers}
    >
      <ImageCanvas src={image.src} rect={rect} />
      {children}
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
