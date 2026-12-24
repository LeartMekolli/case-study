import { useSelf, useUpdateMyPresence } from "@liveblocks/react/suspense";
import { useCallback, useEffect } from "react";
import { usePinnedThreads } from "../hooks/usePinnedThreads";
import { usePressGuard } from "../hooks/usePressGuard";
import { useRevealPin } from "../hooks/useRevealPin";
import { useSendGuards } from "../hooks/useSendGuards";
import { imageToScreen, Spot } from "../lib/anchor";
import { choosePlacement } from "../lib/placement";
import { dropDeletedThread, Selection } from "../lib/selection";
import { useCanvas } from "./CanvasContext";
import { CommentPanel, PhoneComposer, PhoneThread } from "./CommentPanel";
import { NewCommentPin } from "./NewCommentPin";
import { PhonePin } from "./PhonePin";
import { Pin } from "./Pin";

/**
 * The comments layer, on top of the image. Each thread's pin is drawn at
 * its spot on the image, converted to screen pixels with the current
 * rect, so pins follow every pan and zoom.
 *
 * The layer itself lets clicks through to the image (pointer-events: none
 * in CSS); only the pins catch them.
 *
 * Larger screens open threads in a popup beside the pin; phones (narrower
 * than 640px) open them in a panel at the bottom of the screen.
 */
export function CommentsCanvas() {
  const threads = usePinnedThreads();
  const { rect, area, phone, selection, select, setCommentsReady, panBy } =
    useCanvas();
  const isPressing = usePressGuard();
  const userId = useSelf((me) => me.id);
  const close = useCallback(() => select(null), [select]);
  const { onNewSubmit, onReplySubmit } = useSendGuards(select);

  // Phones: slide the selected pin above the panel when it opens.
  const spot = selectedSpot(selection, threads);
  const pinY = spot && rect ? imageToScreen(spot, rect).y : null;
  useRevealPin(selection, pinY, area?.height ?? null, phone, panBy);

  // Tell the canvas taps can open comments now (and not after unmount,
  // e.g. when the connection fails and the error message replaces us).
  useEffect(() => {
    setCommentsReady(true);
    return () => setCommentsReady(false);
  }, [setCommentsReady]);

  // Show others where this person is writing a new comment (a faded pin,
  // WritingPins). Only new comments: a reply's pin is already on screen.
  const updateMyPresence = useUpdateMyPresence();
  const writingAt = selection?.kind === "new" ? selection.spot : null;
  // Cleared again when it changes or this layer goes (e.g. after a crash),
  // so nobody is left seeing a pin for a box that's gone.
  useEffect(() => {
    updateMyPresence({ writingAt });
    return () => updateMyPresence({ writingAt: null });
  }, [writingAt, updateMyPresence]);

  // If the open thread was deleted (by anyone), close it.
  const threadIds = threads.map((thread) => thread.id);
  const current = dropDeletedThread(selection, threadIds);
  useEffect(() => {
    if (current !== selection) select(null);
  }, [current, selection, select]);

  if (!rect || !area) return null; // canvas not measured yet

  if (phone) {
    // The open thread (undefined if it was just deleted: the selection is
    // cleared above, and the panel isn't drawn meanwhile).
    const openThread =
      selection?.kind === "thread"
        ? threads.find((t) => t.id === selection.id)
        : undefined;

    return (
      <div className="comments-layer">
        {threads.map((thread) => (
          <PhonePin
            key={thread.id}
            userId={thread.comments[0]?.userId}
            position={imageToScreen(thread.metadata, rect)}
            resolved={thread.resolved}
            open={selection?.kind === "thread" && selection.id === thread.id}
            onSelect={() => select({ kind: "thread", id: thread.id })}
          />
        ))}

        {/* Marks the spot of the new comment being written. */}
        {selection?.kind === "new" && (
          <PhonePin
            userId={userId}
            position={imageToScreen(selection.spot, rect)}
          />
        )}

        {openThread && selection?.kind === "thread" && (
          <CommentPanel onClose={close}>
            <PhoneThread
              thread={openThread}
              error={selection.error}
              onReplySubmit={onReplySubmit(openThread.id)}
            />
          </CommentPanel>
        )}
        {selection?.kind === "new" && (
          <CommentPanel onClose={close}>
            <PhoneComposer
              spot={selection.spot}
              draft={selection.draft}
              error={selection.error}
              failedAt={selection.failedAt}
              onSubmit={onNewSubmit(selection.spot, close)}
            />
          </CommentPanel>
        )}
      </div>
    );
  }

  // Liveblocks' popups report open/close requests here.
  // - open: a pin was clicked → open its thread (closing anything else).
  // - close during a press: the popup reacting to a pan, zoom or tap
  //   outside it → ignored; our tap rule decides what a tap closes.
  // - close while the @mention list is open: Esc was meant for the list,
  //   but the popup hears it first (see isPickingMention) → keep the box
  //   and its text, and close only the list.
  // - close otherwise (Esc) → close.
  const handleOpenChange = (target: Selection) => (open: boolean) => {
    if (open) select(target);
    else if (isPickingMention()) closeMentionList();
    else if (!isPressing()) select(null);
  };

  // Where the new-comment box's pin is, if one is open.
  const newPosition =
    selection?.kind === "new" ? imageToScreen(selection.spot, rect) : null;

  return (
    <div className="comments-layer">
      {threads.map((thread) => {
        const position = imageToScreen(thread.metadata, rect);
        const isOpen =
          selection?.kind === "thread" && selection.id === thread.id;
        return (
          <Pin
            key={thread.id}
            thread={thread}
            position={position}
            placement={choosePlacement(position, rect)}
            open={isOpen}
            error={isOpen ? selection.error : undefined}
            onOpenChange={handleOpenChange({ kind: "thread", id: thread.id })}
            onReplySubmit={onReplySubmit(thread.id)}
          />
        );
      })}

      {newPosition && selection?.kind === "new" && (
        <NewCommentPin
          spot={selection.spot}
          position={newPosition}
          placement={choosePlacement(newPosition, rect)}
          draft={selection.draft}
          error={selection.error}
          failedAt={selection.failedAt}
          onOpenChange={handleOpenChange(selection)}
          // Sent: close the box; the new pin shows closed.
          onSubmit={onNewSubmit(selection.spot, close)}
        />
      )}
    </div>
  );
}

/**
 * Whether Liveblocks' @mention list is open. Liveblocks' popups listen
 * for Esc on the whole page before the comment box does, so on Esc they
 * ask to close before the box can close just its list.
 */
function isPickingMention(): boolean {
  return document.querySelector(".lb-composer-suggestions") !== null;
}

/**
 * Closes the @mention list by taking focus out of the comment box (the
 * list only shows while the box has focus); the text stays. Needed
 * because the popup marks the Esc as handled, so the box skips it.
 */
function closeMentionList() {
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
}

/** Where on the image the open thread or new comment is, if anything. */
function selectedSpot(
  selection: Selection,
  threads: { id: string; metadata: Spot }[]
): Spot | null {
  if (selection?.kind === "new") return selection.spot;
  if (selection?.kind === "thread") {
    return threads.find((t) => t.id === selection.id)?.metadata ?? null;
  }
  return null;
}
