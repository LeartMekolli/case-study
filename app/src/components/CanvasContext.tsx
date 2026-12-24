import { createContext, useContext } from "react";
import { Spot } from "../lib/anchor";
import { Selection } from "../lib/selection";
import { Point, Rect, Size } from "../lib/viewport";

/**
 * What the canvas shares with the comments layer: where the image is
 * drawn and how big the canvas is (null until measured), and what is
 * open. Lives outside Liveblocks, so it works even while the connection
 * is loading.
 */
export type CanvasState = {
  rect: Rect | null;
  // The canvas size (the visible area), null until measured. Phones use
  // it to keep a pin above the bottom panel (height).
  area: Size | null;
  // Whether the screen is phone-sized (isPhone of the window's width, not
  // the canvas's: with the sidebar open the canvas is narrower, but a
  // tablet or laptop is still not a phone). Phones open threads and the
  // comments list in the bottom panel.
  phone: boolean;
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
  // Glide the image so `spot` (a pin) lands on `target` (canvas point),
  // keeping the zoom. The comments list uses it (see flyTarget).
  flyTo: (spot: Spot, target: Point) => void;
  // The canvas element (null until mounted). The live-cursor layer listens
  // to mouse moves on it directly, so moves don't re-render the canvas.
  canvasElement: HTMLDivElement | null;
  // Whether the comments list is open (the sidebar; the bottom panel on
  // phones).
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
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
