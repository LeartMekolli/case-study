"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RoomProvider } from "@liveblocks/react/suspense";
import { Loading } from "../components/Loading";
import { ClientSideSuspense } from "@liveblocks/react";
import { ErrorBoundary } from "react-error-boundary";
import { CommentsCanvas } from "../components/CommentsCanvas";
import { ConnectionBanner } from "../components/ConnectionBanner";
import { CanvasViewport } from "../components/CanvasViewport";
import { CANVAS_IMAGE } from "../config";

export default function Page() {
  const roomId = useExampleRoomId("liveblocks:examples:image-comments-1");
  const [commentsCrashed, setCommentsCrashed] = useState(false);

  return (
    // The image is drawn by CanvasViewport, outside the room: it never waits
    // for, or breaks with, Liveblocks.
    <CanvasViewport image={CANVAS_IMAGE}>
      {/* Comments layer on top; only this part waits for Liveblocks. */}
      <RoomProvider id={roomId}>
        {/* Outside the loading boundary, so it shows while comments are
            stuck loading or the connection is down. */}
        <ConnectionBanner crashed={commentsCrashed} />
        {/* If the comments layer crashes, it disappears (fallback null) and
            the banner says so, with Retry; the image keeps working. */}
        <ErrorBoundary
          fallback={null}
          onError={() => setCommentsCrashed(true)}
        >
          <ClientSideSuspense fallback={<Loading />}>
            <CommentsCanvas />
          </ClientSideSuspense>
        </ErrorBoundary>
      </RoomProvider>
    </CanvasViewport>
  );
}

/**
 * This function is used when deploying an example on liveblocks.io.
 * You can ignore it completely if you run the example locally.
 */
function useExampleRoomId(roomId: string) {
  const params = useSearchParams();
  const exampleId = params?.get("exampleId");

  const exampleRoomId = useMemo(() => {
    return exampleId ? `${roomId}-${exampleId}` : roomId;
  }, [roomId, exampleId]);

  return exampleRoomId;
}
