import { Avatars } from "./Avatars";
import { CommentsButton } from "./CommentsButton";

/** Top-right corner of the canvas: who's online, and the comments list. */
export function TopBar() {
  return (
    <div className="top-bar">
      <Avatars />
      <CommentsButton />
    </div>
  );
}
