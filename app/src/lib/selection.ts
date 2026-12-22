import { screenToImage, Spot } from "./anchor";
import { Point, Rect } from "./viewport";

/**
 * What is open on the canvas. Only one thing at a time: nothing, the
 * comment box for a new comment at `spot`, or an existing thread.
 */
export type Selection =
  | null
  | { kind: "new"; spot: Spot }
  | { kind: "thread"; id: string };

/**
 * What a tap on the canvas does:
 * - something is open → close it (and do nothing else)
 * - the tap is on the image → open the comment box there
 * - otherwise (outside the image, or image not loaded: rect null) → nothing
 */
export function nextSelection(
  current: Selection,
  point: Point,
  rect: Rect | null
): Selection {
  if (current !== null) return null;
  if (rect === null) return null;

  const spot = screenToImage(point, rect);
  return spot ? { kind: "new", spot } : null;
}

/**
 * If the open thread was deleted (e.g. by another user), nothing is open
 * any more. Without this, the next tap would only "close" a thread nobody
 * can see.
 */
export function dropDeletedThread(
  selection: Selection,
  threadIds: string[]
): Selection {
  if (selection?.kind === "thread" && !threadIds.includes(selection.id)) {
    return null;
  }
  return selection;
}
