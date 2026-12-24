import { useThreads } from "@liveblocks/react/suspense";
import { isValidSpot } from "../lib/anchor";
import { useCanvas } from "./CanvasContext";

/** Opens and closes the comments list. N = threads not yet resolved. */
export function CommentsButton() {
  const { sidebarOpen, setSidebarOpen } = useCanvas();
  // The same threads the canvas draws (valid spots only).
  const open = useThreads().threads.filter(
    (t) => isValidSpot(t.metadata) && !t.resolved
  ).length;

  return (
    <button
      type="button"
      className="comments-button"
      aria-pressed={sidebarOpen}
      onClick={() => setSidebarOpen(!sidebarOpen)}
    >
      Comments ({open})
    </button>
  );
}
