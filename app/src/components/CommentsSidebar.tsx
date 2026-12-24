import { useThreads } from "@liveblocks/react/suspense";
import { ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useThreadLink } from "../hooks/useThreadLink";
import { isValidSpot } from "../lib/anchor";
import { flyTarget } from "../lib/flyTo";
import { ThreadFilter } from "../lib/threadList";
import { useCanvas } from "./CanvasContext";
import { CommentsList } from "./CommentsList";

/**
 * The comments list, while open (the Comments button and the × open and
 * close it): docked on the right of the canvas, or in the bottom panel on
 * phones. Clicking a row opens its thread and glides its pin into view,
 * keeping the zoom. Also opens links to a comment (useThreadLink).
 *
 * Always mounted, so the filter is kept while it's closed.
 */
export function CommentsSidebar() {
  const { area, phone, sidebarOpen, setSidebarOpen, selection, select, flyTo } =
    useCanvas();
  const { threads: allThreads } = useThreads();
  // The same threads the canvas draws (valid spots only). Memoised, so the
  // list below only redraws when the threads change, not on every pan.
  const threads = useMemo(
    () => allThreads.filter((t) => isValidSpot(t.metadata)),
    [allThreads]
  );
  const [filter, setFilter] = useState<ThreadFilter>("open");

  // Open the thread and glide its pin into view (even if it was off
  // screen); its popup opens straight away and follows the pin. On phones
  // the thread opens in the bottom panel (which closes the list) and the
  // pin glides to the middle of the space above it.
  const openThread = useCallback(
    (id: string) => {
      const thread = threads.find((t) => t.id === id);
      if (!thread || !area) return;
      select(
        phone ? { kind: "thread", id, fromList: true } : { kind: "thread", id }
      );
      flyTo(thread.metadata, flyTarget(area, phone));
    },
    [threads, area, phone, select, flyTo]
  );

  const notice = useThreadLink(threads, openThread, setFilter);
  const close = useCallback(() => setSidebarOpen(false), [setSidebarOpen]);

  if (!sidebarOpen) return null;

  return (
    <SidebarFrame phone={phone} onClose={close}>
      <CommentsList
        threads={threads}
        openThreadId={selection?.kind === "thread" ? selection.id : null}
        notice={notice}
        filter={filter}
        onFilterChange={setFilter}
        onSelect={openThread}
      />
    </SidebarFrame>
  );
}

/** While connecting: the open list with a loading message. */
export function CommentsSidebarLoading() {
  const { phone, sidebarOpen, setSidebarOpen } = useCanvas();
  const close = useCallback(() => setSidebarOpen(false), [setSidebarOpen]);
  if (!sidebarOpen) return null;
  return (
    <SidebarFrame phone={phone} onClose={close}>
      <p className="comments-empty">Loading comments…</p>
    </SidebarFrame>
  );
}

/**
 * The list's frame: a title and ×. On larger screens a sidebar next to the
 * canvas; on phones the bottom panel (like CommentPanel: rendered into
 * <body>, outside the canvas's touch handling, and Esc closes it).
 */
function SidebarFrame({
  phone,
  onClose,
  children,
}: {
  phone: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!phone) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [phone, onClose]);

  const content = (
    // lb-root: Liveblocks' theme colours, so it matches the threads in
    // light and dark mode.
    <aside
      ref={blockPageZoom}
      className={`lb-root ${phone ? "comment-panel" : "comments-sidebar"}`}
      aria-label="Comments"
    >
      <header className="comments-sidebar-header">
        <h2>Comments</h2>
        <button
          type="button"
          className="comments-close"
          aria-label="Close comments"
          onClick={onClose}
        >
          ✕
        </button>
      </header>
      {children}
    </aside>
  );

  return phone ? createPortal(content, document.body) : content;
}

/**
 * A trackpad pinch arrives as a wheel event with ctrlKey set. Over the
 * sidebar, cancel it, so the browser doesn't zoom the whole page (the
 * canvas does the same for its own wheel events). A native listener,
 * because React's onWheel can't cancel (it's passive). Normal scrolling
 * of the list is untouched.
 */
function blockPageZoom(element: HTMLElement | null) {
  if (!element) return;
  const onWheel = (e: WheelEvent) => {
    if (e.ctrlKey) e.preventDefault();
  };
  element.addEventListener("wheel", onWheel, { passive: false });
  return () => element.removeEventListener("wheel", onWheel);
}
