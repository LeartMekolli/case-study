import { ReactNode } from "react";
import { useElementSize } from "../hooks/useElementSize";
import { usePanDrag } from "../hooks/usePanDrag";
import { useViewport } from "../hooks/useViewport";
import { getImageRect, Size } from "../lib/viewport";
import { ImageCanvas } from "./ImageCanvas";

/**
 * The canvas: owns its size, the user's view (pan/zoom) and where the
 * image is drawn. Drags anywhere on it pan the image, including over the
 * comments layer passed in as `children`.
 */
export function CanvasViewport({
  image,
  children,
}: {
  image: { src: string; size: Size };
  children: ReactNode;
}) {
  const [containerRef, containerSize] = useElementSize<HTMLDivElement>();
  const { view, panBy } = useViewport(containerSize, image.size);
  const { isDragging, handlers } = usePanDrag(panBy);

  const rect = containerSize
    ? getImageRect(containerSize, image.size, view)
    : null;

  return (
    <div
      ref={containerRef}
      className="canvas-viewport"
      data-dragging={isDragging || undefined}
      {...handlers}
    >
      <ImageCanvas src={image.src} rect={rect} />
      {children}
    </div>
  );
}
