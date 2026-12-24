"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RoomProvider } from "@liveblocks/react/suspense";
import { Loading } from "../components/Loading";
import { ClientSideSuspense } from "@liveblocks/react";
import { ErrorBoundary } from "react-error-boundary";
import { CommentsCanvas } from "../components/CommentsCanvas";
import {
  CommentsSidebar,
  CommentsSidebarLoading,
} from "../components/CommentsSidebar";
import { ConnectionBanner } from "../components/ConnectionBanner";
import { CanvasViewport } from "../components/CanvasViewport";
import { LiveCursors } from "../components/LiveCursors";
import { TopBar } from "../components/TopBar";
import { WritingPins } from "../components/WritingPins";
import { CANVAS_IMAGE } from "../config";

export default function Page() {
  const roomId = useExampleRoomId("liveblocks:examples:image-comments-1");
  const [commentsCrashed, setCommentsCrashed] = useState(false);

  return (
    // RoomProvider doesn't wait for anything itself (it renders its children
    // straight away and connects in the background), so the image, drawn by
    // CanvasViewport, never waits for Liveblocks. Only the parts inside
    // ClientSideSuspense below wait for the connection.
    <RoomProvider
      id={roomId}
      initialPresence={{ cursor: null, writingAt: null }}
    >
      <CanvasViewport
        image={CANVAS_IMAGE}
        sidebar={
          // Its own boundaries (it's outside the canvas), with the same
          // crash handling: a crash shows in the banner.
          <ErrorBoundary
            fallback={null}
            onError={() => setCommentsCrashed(true)}
          >
            <ClientSideSuspense fallback={<CommentsSidebarLoading />}>
              <CommentsSidebar />
            </ClientSideSuspense>
          </ErrorBoundary>
        }
      >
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
            <WritingPins />
            <LiveCursors />
            <TopBar />
          </ClientSideSuspense>
        </ErrorBoundary>
      </CanvasViewport>
    </RoomProvider>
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
