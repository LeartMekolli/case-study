import { CommentBody } from "@liveblocks/client";
import { screenToImage, Spot } from "./anchor";
import { Point, Rect } from "./viewport";

/**
 * What is open on the canvas. Only one thing at a time: nothing, the
 * comment box for a new comment at `spot`, or an existing thread.
 *
 * When a send failed, `draft` keeps the typed text (to refill the box),
 * `error` says what went wrong, and `failedAt` is new for every failure (so
 * the box refills again even if the same text fails twice).
 */
export type Selection =
  | null
  | {
      kind: "new";
      spot: Spot;
      draft?: CommentBody;
      error?: string;
      failedAt?: number;
    }
  | {
      kind: "thread";
      id: string;
      error?: string;
      // Opened from the comments list on a phone: the list already glided
      // the pin above the panel (useRevealPin skips its slide).
      fromList?: boolean;
    };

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

/**
 * Whether two selections show the same thing: the same thread, or a new
 * comment at the same spot. A send makes a new selection object (to clear
 * or set an error), but it's still the same opening, so e.g. the phone
 * panel's slide (useRevealPin) doesn't run again.
 */
export function sameOpening(a: Selection, b: Selection): boolean {
  if (a === null || b === null) return a === b;
  if (a.kind === "thread" && b.kind === "thread") return a.id === b.id;
  if (a.kind === "new" && b.kind === "new") {
    return a.spot.x === b.spot.x && a.spot.y === b.spot.y;
  }
  return false;
}
