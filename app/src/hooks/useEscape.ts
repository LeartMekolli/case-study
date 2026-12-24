import { useEffect } from "react";

/**
 * Calls `onEscape` when Esc is pressed anywhere on the page, while
 * `enabled`. The phone panels use it, as Liveblocks' popups close on Esc on
 * larger screens.
 *
 * Skips an Esc something inside already handled: the comment box uses Esc
 * to close its @mention list, and that shouldn't close the panel (and
 * lose the text) too.
 */
export function useEscape(onEscape: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) onEscape();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onEscape, enabled]);
}
