import { ImageState } from "../hooks/useImage";
import { Rect } from "../lib/viewport";

/**
 * Draws the image at `rect` and shows the loading / error states. Both
 * come from CanvasViewport, which also needs the load status (taps only
 * add comments once the image has loaded). Rendered outside Liveblocks,
 * so it appears even if the connection fails.
 */
export function ImageCanvas({
  image,
  rect,
}: {
  image: ImageState;
  rect: Rect | null;
}) {
  const { status, url, onLoad, onError, retry } = image;

  return (
    <div className="image-canvas">
      {/* Drawn while loading too (hidden), so the browser fetches it. On
          error it's removed; Retry renders it again with a new URL. */}
      {rect && status !== "error" && (
        <PlacedImage
          src={url}
          rect={rect}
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
