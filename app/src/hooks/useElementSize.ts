import { RefCallback, useCallback, useState } from "react";
import { Size } from "../lib/viewport";

/**
 * Tracks an element's size, updating live as it resizes (window resize,
 * phone rotation). Size is null until the element has been measured.
 *
 * Usage: const [ref, size] = useElementSize<HTMLDivElement>();
 *        <div ref={ref} />
 */
export function useElementSize<T extends HTMLElement>(): [
  RefCallback<T>,
  Size | null,
] {
  const [size, setSize] = useState<Size | null>(null);

  const ref = useCallback((element: T | null) => {
    if (!element) return;

    // Measure right away, so the first paint already has a size.
    // (ResizeObserver only reports a moment later.)
    const { width, height } = element.getBoundingClientRect();
    setSize({ width, height });

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    observer.observe(element);

    // React 19 calls this when the element is removed.
    return () => observer.disconnect();
  }, []);

  return [ref, size];
}
