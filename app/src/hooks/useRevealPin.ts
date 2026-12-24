import { useEffect, useRef } from "react";
import { sameOpening, Selection } from "../lib/selection";
import { revealOffset } from "../lib/panel";

/**
 * Phones: when the comment panel opens, slide the image up once so the
 * selected pin sits above the panel instead of behind it.
 *
 * `pinY` is the selected pin's top on screen (null if nothing is open).
 * Runs once per opening: later pans and zooms are left alone, and closing
 * doesn't move the image back.
 */
export function useRevealPin(
  selection: Selection,
  pinY: number | null,
  areaHeight: number | null,
  enabled: boolean,
  panBy: (dx: number, dy: number) => void
) {
  // The selection we last slid into view, so each opening slides once.
  const revealed = useRef<Selection>(null);

  useEffect(() => {
    if (selection === null) {
      revealed.current = null;
      return;
    }
    if (!enabled || pinY === null || areaHeight === null) return;
    // Already done for this opening. Compared by what is open, not by
    // object: sending a reply makes a new selection for the same thread.
    if (sameOpening(selection, revealed.current)) return;

    revealed.current = selection;
    // Opened from the comments list: the fly-to glide already brings the
    // pin above the panel, and this slide (a pan) would stop that glide
    // halfway.
    if (selection.kind === "thread" && selection.fromList) return;

    const offset = revealOffset(pinY, areaHeight);
    if (offset > 0) panBy(0, -offset); // negative = move the image up
  }, [selection, pinY, areaHeight, enabled, panBy]);
}
