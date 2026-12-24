import {
  ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import { useElementSize } from "../hooks/useElementSize";
import { useImage } from "../hooks/useImage";
import { useMergedRef } from "../hooks/useMergedRef";
import { useCanvasGestures } from "../hooks/useCanvasGestures";
import { useViewport } from "../hooks/useViewport";
import { useWheelZoom } from "../hooks/useWheelZoom";
import { isOnImage } from "../lib/anchor";
import { isPhone, isWide } from "../lib/breakpoint";
import { nextSelection, Selection } from "../lib/selection";
import { fitPadding, getImageRect, Point, Size } from "../lib/viewport";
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
 *
 * `sidebar` (the comments list) is drawn next to the canvas, inside the
 * same CanvasContext, so it shares the selection. Opening it makes the
 * canvas narrower, which keeps zoom and pan like any resize.
 */
export function CanvasViewport({
  image,
  children,
  sidebar,
}: {
  image: { src: string; size: Size };
  children: ReactNode;
  sidebar?: ReactNode;
}) {
  const [containerRef, containerSize] = useElementSize<HTMLDivElement>();
  // The whole page (canvas + sidebar), to tell phones by the screen's
  // width rather than the canvas's.
  const [layoutRef, layoutSize] = useElementSize<HTMLDivElement>();
  const phone = layoutSize !== null && isPhone(layoutSize.width);
  const padding = fitPadding(phone);
  const {
    view,
    panBy,
    zoomAt,
    zoomIn,
    zoomOut,
    fit,
    flyTo,
    startPinch,
    pinch,
  } = useViewport(containerSize, image.size, padding);
  const imageState = useImage(image.src);
  const [selection, setSelection] = useState<Selection>(null);
  const [commentsReady, setCommentsReady] = useState(false);

  // The comments sidebar starts open on wide screens and closed on smaller
  // ones. Set before the first paint (layout effect), so the image is
  // never seen at full width and then shrinking. (Not in useState: the
  // server, which has no window, renders this page too.)
  const [sidebarOpen, setSidebarOpenState] = useState(false);
  useLayoutEffect(() => {
    setSidebarOpenState(isWide(window.innerWidth));
  }, []);

  // Phones have one bottom panel, for the comments list or for a thread
  // (or the new-comment box). Opening one closes the other, here, where
  // both are opened.
  const select = useCallback(
    (next: Selection) => {
      setSelection(next);
      if (phone && next !== null) setSidebarOpenState(false);
    },
    [phone]
  );
  const setSidebarOpen = useCallback(
    (open: boolean) => {
      setSidebarOpenState(open);
      if (phone && open) setSelection(null);
    },
    [phone]
  );
  // The same rule when the screen turns into a phone (a narrowed window, a
  // rotated tablet) with both open: the thread stays, the list closes.
  // Runs only when `phone` changes (the selection is read as it is then);
  // the two functions above keep the rule from then on.
  useEffect(() => {
    if (phone && selection !== null) setSidebarOpenState(false);
  }, [phone]);

  // Memoised so it (and the context below) only changes when the view or
  // the canvas size does, not on every render.
  const rect = useMemo(
    () =>
      containerSize
        ? getImageRect(containerSize, image.size, view, padding)
        : null,
    [containerSize, image.size, view, padding]
  );

  // Taps only add comments once the image has loaded and the comments
  // layer is on screen (rect null = no).
  const tapRect =
    imageState.status === "loaded" && commentsReady ? rect : null;
  const onTap = useCallback(
    (point: Point) => select(nextSelection(selection, point, tapRect)),
    [select, selection, tapRect]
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
  // The element itself, shared so the live-cursor layer can listen to it.
  const [canvasElement, setCanvasElement] = useState<HTMLDivElement | null>(
    null
  );
  // One element, three refs: measure it, listen to its wheel, share it.
  const measureAndWheelRef = useMergedRef(containerRef, wheelRef);
  const ref = useMergedRef(measureAndWheelRef, setCanvasElement);

  const canvas = useMemo(
    () => ({
      rect,
      area: containerSize,
      phone,
      selection,
      select,
      setCommentsReady,
      commentsReady,
      panBy,
      flyTo,
      canvasElement,
      sidebarOpen,
      setSidebarOpen,
    }),
    [
      rect,
      containerSize,
      phone,
      selection,
      commentsReady,
      panBy,
      flyTo,
      canvasElement,
      sidebarOpen,
      select,
      setSidebarOpen,
    ]
  );

  return (
    <CanvasProvider value={canvas}>
      <div ref={layoutRef} className="app-layout">
        <div
          ref={ref}
          className="canvas-viewport"
          data-dragging={isDragging || undefined}
          {...handlers}
        >
          <ImageCanvas image={imageState} rect={rect} />
          {children}
          {/* After the comments layer, so it sits on top. */}
          <ZoomControls
            zoom={view.zoom}
            onZoomIn={zoomIn}
            onZoomOut={zoomOut}
            onFit={fit}
          />
        </div>
        {/* Outside the canvas: its drags, taps and wheel don't reach here. */}
        {sidebar}
      </div>
    </CanvasProvider>
  );
}
