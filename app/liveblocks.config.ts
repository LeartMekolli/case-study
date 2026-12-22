declare global {
  interface Liveblocks {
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
