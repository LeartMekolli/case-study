import { useElementSize } from "../hooks/useElementSize";
import { useImage } from "../hooks/useImage";
import { getImageRect, Rect, Size } from "../lib/viewport";

/**
 * Shows the image fitted and centred in the available space.
 * Rendered outside Liveblocks, so it appears even if the connection fails.
 */
export function ImageCanvas({ src, size }: { src: string; size: Size }) {
  const [containerRef, containerSize] = useElementSize<HTMLDivElement>();
  const { status, url, onLoad, onError, retry } = useImage(src);

  return (
    <div ref={containerRef} className="image-canvas">
      {/* Drawn while loading too (hidden), so the browser fetches it. On
          error it's removed; Retry renders it again with a new URL. */}
      {containerSize && status !== "error" && (
        <PlacedImage
          src={url}
          rect={getImageRect(containerSize, size)}
          visible={status === "loaded"}
          onLoad={onLoad}
          onError={onError}
        />
      )}

      {status === "loading" && (
        <div className="image-canvas-message" aria-live="polite">
          Loading image…
        </div>
      )}

      {status === "error" && (
        <div className="image-canvas-message" role="alert">
          <p>Couldn&apos;t load the image.</p>
          <button type="button" onClick={retry}>
            Retry
          </button>
        </div>
      )}
    </div>
  );
}

function PlacedImage({
  src,
  rect,
  visible,
  onLoad,
  onError,
}: {
  src: string;
  rect: Rect;
  visible: boolean;
  onLoad: () => void;
  onError: () => void;
}) {
  return (
    // Plain <img> on purpose: we position and size it ourselves.
    <img
      src={src}
      alt="Image to comment on"
      draggable={false}
      onLoad={onLoad}
      onError={onError}
      style={{
        width: rect.width,
        height: rect.height,
        transform: `translate(${rect.x}px, ${rect.y}px)`,
        visibility: visible ? "visible" : "hidden",
      }}
    />
  );
}
