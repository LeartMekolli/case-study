import { useSearchParams } from "next/navigation";
import {
  Dispatch,
  SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import { useCanvas } from "../components/CanvasContext";
import { filterForLink } from "../lib/threadLink";
import { ThreadFilter } from "../lib/threadList";

/**
 * Opens a link to a comment (`?thread=…`, from a row's copy-link button):
 * - larger screens: opens the sidebar, then flies to the thread and opens it;
 * - phones: flies to it and opens it in the bottom panel (the list stays
 *   closed);
 * - the thread isn't there: opens the list with a notice, and keeps
 *   waiting, because a link opened just after the comment was written can
 *   load before the comment does. If it arrives, it opens as above.
 * Closing the list ends the link. The address keeps `?thread=`, so a
 * reload opens it again.
 *
 * Returns the notice to show above the list (undefined: none).
 */
export function useThreadLink(
  threads: { id: string; resolved: boolean }[],
  openThread: (id: string) => void,
  setFilter: Dispatch<SetStateAction<ThreadFilter>>
): string | undefined {
  const { area, phone, sidebarOpen, setSidebarOpen, canvasElement } =
    useCanvas();
  const linkParam = useSearchParams().get("thread");
  // The link, until it has been opened (or the list closed).
  const [pending, setPending] = useState(linkParam);
  const [notice, setNotice] = useState<string>();
  // A linked thread to fly to once the sidebar is open (see below).
  const [toFly, setToFly] = useState<string | null>(null);

  // 1. Look for the linked thread once the canvas has a size, and again
  //    whenever the threads change (while it hasn't been found).
  useEffect(() => {
    if (!pending || !area) return;
    const thread = threads.find((t) => t.id === pending);

    if (thread) {
      setPending(null);
      setNotice(undefined);
      // Show its row: a resolved thread is hidden by "Open".
      setFilter((f) => filterForLink(f, thread.resolved));
      if (phone) {
        openThread(thread.id);
      } else {
        setSidebarOpen(true);
        setToFly(thread.id);
      }
    } else if (!notice) {
      // Not there (yet): say so once, and keep looking.
      setNotice("That comment no longer exists.");
      setSidebarOpen(true);
    }
  }, [pending, area, threads, notice, phone, openThread, setFilter, setSidebarOpen]);

  // 2. Opening the sidebar makes the canvas narrower, which moves its
  //    middle. So fly only once the canvas size we have (area) is the size
  //    it has on screen: straight away if the sidebar was already open,
  //    otherwise once the resize has been measured.
  useEffect(() => {
    if (!toFly || !sidebarOpen || !area || !canvasElement) return;
    if (Math.abs(canvasElement.clientWidth - area.width) >= 1) return;
    setToFly(null);
    openThread(toFly);
  }, [toFly, sidebarOpen, area, canvasElement, openThread]);

  // 3. Closing the list (open → closed, not while it starts closed) ends
  //    the link: the notice goes, and nothing is waiting any more.
  const wasOpen = useRef(sidebarOpen);
  useEffect(() => {
    if (wasOpen.current && !sidebarOpen) {
      setNotice(undefined);
      setPending(null);
      setToFly(null);
    }
    wasOpen.current = sidebarOpen;
  }, [sidebarOpen]);

  return notice;
}
