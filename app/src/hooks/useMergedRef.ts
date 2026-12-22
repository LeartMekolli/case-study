import { RefCallback, useCallback } from "react";

/**
 * Lets one element take two callback refs (e.g. measuring its size and
 * listening to the wheel). Runs both cleanups when the element is removed.
 *
 * Both refs must be stable (wrapped in useCallback), otherwise React would
 * re-attach them on every render.
 */
export function useMergedRef<T>(
  first: RefCallback<T>,
  second: RefCallback<T>
): RefCallback<T> {
  return useCallback(
    (element: T | null) => {
      const cleanupFirst = first(element);
      const cleanupSecond = second(element);
      return () => {
        if (typeof cleanupFirst === "function") cleanupFirst();
        if (typeof cleanupSecond === "function") cleanupSecond();
      };
    },
    [first, second]
  );
}
