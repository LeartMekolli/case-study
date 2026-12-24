declare global {
  interface Liveblocks {
    // Live, per-person state (gone when they leave). Both are spots on the
    // image as fractions, like thread metadata, so they land on the same
    // part of the image on every screen:
    // - cursor: where their mouse is (null: off the canvas, or a phone).
    //   May be outside 0–1 when the mouse is on the background.
    // - writingAt: where their new-comment box is open (null: none).
    Presence: {
      cursor: { x: number; y: number } | null;
      writingAt: { x: number; y: number } | null;
    };
    // Custom user info set when authenticating with a secret key
    UserMeta: {
      id: string; // Accessible through `user.id`
      info: {
        name: string;
        avatar: string;
      }; // Accessible through `user.info`
    };
    // Custom metadata set on threads, for useThreads, useCreateThread, etc.
    // Where the comment is pinned, as fractions of the image (0–1):
    // { x: 0.62, y: 0.3 } = 62% across, 30% down. Same on every screen.
    ThreadMetadata: {
      x: number;
      y: number;
    };
  }
}

export {};
