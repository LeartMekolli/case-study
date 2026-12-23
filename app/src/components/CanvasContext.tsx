import { createContext, useContext } from "react";
import { Selection } from "../lib/selection";
import { Rect, Size } from "../lib/viewport";

/**
 * What the canvas shares with the comments layer: where the image is
 * drawn and how big the canvas is (null until measured), and what is
 * open. Lives outside Liveblocks, so it works even while the connection
 * is loading.
 */
export type CanvasState = {
  rect: Rect | null;
  // The canvas size (the visible area), null until measured. Phones use
  // it to show the bottom panel (width) and keep a pin above it (height).
  area: Size | null;
  selection: Selection;
  select: (selection: Selection) => void;
  // The comments layer reports when it is on screen (connected to
  // Liveblocks). Until then taps are ignored, so they can't open a comment
  // box nobody can see.
  setCommentsReady: (ready: boolean) => void;
  // Whether comments are ready. The connection banner says "Connecting…"
  // (and later offers Retry) while they aren't.
  commentsReady: boolean;
  // Move the image (same as dragging). Phones use it to slide a pin
  // above the comment panel.
  panBy: (dx: number, dy: number) => void;
};

const CanvasContext = createContext<CanvasState | null>(null);

export const CanvasProvider = CanvasContext.Provider;

export function useCanvas(): CanvasState {
  const canvas = useContext(CanvasContext);
  if (!canvas) {
    throw new Error("useCanvas must be used inside CanvasViewport");
  }
  return canvas;
}
