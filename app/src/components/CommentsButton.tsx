import { usePinnedThreads } from "../hooks/usePinnedThreads";
import { useCanvas } from "./CanvasContext";

/** Opens and closes the comments list. N = threads not yet resolved. */
export function CommentsButton() {
  const { sidebarOpen, setSidebarOpen } = useCanvas();
  // The same threads the canvas draws.
  const open = usePinnedThreads().filter((t) => !t.resolved).length;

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
