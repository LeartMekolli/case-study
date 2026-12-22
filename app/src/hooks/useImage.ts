import { useCallback, useState } from "react";

export type ImageStatus = "loading" | "loaded" | "error";

/** Everything useImage returns (passed from CanvasViewport to ImageCanvas). */
export type ImageState = ReturnType<typeof useImage>;

/**
 * Tracks whether the <img> has loaded, failed, or is still loading,
 * and lets the user retry after a failure.
 *
 * Usage: const { status, url, onLoad, onError, retry } = useImage(src);
 *        <img src={url} onLoad={onLoad} onError={onError} />
 */
export function useImage(src: string) {
  const [status, setStatus] = useState<ImageStatus>("loading");
  const [attempt, setAttempt] = useState(0);

  // A changed URL makes the browser request the file again instead of
  // reusing the failed response. The server ignores the query string.
  const url = attempt === 0 ? src : `${src}?retry=${attempt}`;

  const onLoad = useCallback(() => setStatus("loaded"), []);
  const onError = useCallback(() => setStatus("error"), []);

  const retry = useCallback(() => {
    setStatus("loading");
    setAttempt((n) => n + 1);
  }, []);

  return { status, url, onLoad, onError, retry };
}
