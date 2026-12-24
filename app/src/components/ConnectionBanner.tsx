import { useErrorListener, useLostConnectionListener } from "@liveblocks/react";
import { useEffect, useState } from "react";
import {
  connectionMessage,
  ConnectionState,
  SLOW_MS,
  STUCK_MS,
} from "../lib/connection";
import { useCanvas } from "./CanvasContext";

/**
 * A banner at the top of the screen when comments aren't working:
 * connecting slowly, connection lost, failed, or the comments layer
 * crashed (`crashed`, from page.tsx's error boundary). The last two offer
 * Retry. The image keeps working underneath; it never depends on Liveblocks.
 */
export function ConnectionBanner({ crashed }: { crashed: boolean }) {
  const { commentsReady } = useCanvas();
  // What Liveblocks and the timers tell us; `crashed` comes from outside.
  const [state, setState] = useState<Omit<ConnectionState, "crashed">>({
    lost: false,
    failed: false,
    slow: false,
    stuck: false,
  });

  // Liveblocks only reports drops longer than 5s (short blips reconnect
  // quietly).
  useLostConnectionListener((event) => {
    if (event === "lost") setState((s) => ({ ...s, lost: true }));
    if (event === "restored") {
      setState((s) => ({ ...s, lost: false, failed: false }));
    }
    if (event === "failed") setState((s) => ({ ...s, failed: true }));
  });

  // E.g. signing in failed (missing or wrong secret key).
  useErrorListener((err) => {
    if (err.context.type === "ROOM_CONNECTION_ERROR") {
      setState((s) => ({ ...s, failed: true }));
    }
  });

  // While comments aren't ready: "Connecting…" after SLOW_MS, Retry after
  // STUCK_MS. Liveblocks keeps retrying a failed load instead of reporting
  // it, so time is the only signal we get.
  useEffect(() => {
    if (commentsReady) {
      setState((s) => ({ ...s, slow: false, stuck: false }));
      return;
    }
    const slow = setTimeout(() => setState((s) => ({ ...s, slow: true })), SLOW_MS);
    const stuck = setTimeout(() => setState((s) => ({ ...s, stuck: true })), STUCK_MS);
    return () => {
      clearTimeout(slow);
      clearTimeout(stuck);
    };
  }, [commentsReady]);

  const message = connectionMessage({ ...state, crashed });
  if (!message) return null;

  return (
    <div role="status" className="lb-root connection-banner">
      <span>{message.text}</span>
      {message.canRetry && (
        // A reload fixes every case (sign-in, stuck load, lost socket);
        // the image is cached, so it's quick.
        <button onClick={() => window.location.reload()}>Retry</button>
      )}
    </div>
  );
}
