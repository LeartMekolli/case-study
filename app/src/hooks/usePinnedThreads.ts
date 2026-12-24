import { useThreads } from "@liveblocks/react/suspense";
import { useMemo } from "react";
import { isValidSpot } from "../lib/anchor";

/**
 * The room's threads that have a usable spot on the image (isValidSpot):
 * the ones the canvas draws as pins. Threads with broken saved spots are
 * skipped everywhere (pins, the list, the count), not drawn in a wrong place.
 *
 * Memoised: a new array only when the threads change, not on every render
 * (e.g. every frame of a pan), so memoised lists don't redraw.
 */
export function usePinnedThreads() {
  const { threads } = useThreads();
  return useMemo(
    () => threads.filter((t) => isValidSpot(t.metadata)),
    [threads]
  );
}
