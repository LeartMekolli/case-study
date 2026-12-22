import { MAX_ZOOM, MIN_ZOOM } from "../lib/viewport";

/** Zoom buttons. Shows 100% when the image is fitted to the screen. */
export function ZoomControls({
  zoom,
  onZoomIn,
  onZoomOut,
  onFit,
}: {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
}) {
  return (
    <div className="zoom-controls">
      <button
        type="button"
        aria-label="Zoom out"
        onClick={onZoomOut}
        disabled={zoom <= MIN_ZOOM}
      >
        −
      </button>
      <span className="zoom-controls-level">
        {Math.round(zoom * 100)}%
      </span>
      <button
        type="button"
        aria-label="Zoom in"
        onClick={onZoomIn}
        disabled={zoom >= MAX_ZOOM}
      >
        +
      </button>
      <button
        type="button"
        aria-label="Fit image to screen"
        onClick={onFit}
        className="zoom-controls-fit"
      >
        Fit
      </button>
    </div>
  );
}
