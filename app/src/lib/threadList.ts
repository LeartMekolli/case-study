import { CommentBody, CommentBodyInlineElement } from "@liveblocks/client";
import { userName } from "./users";

/** Which threads the comments list shows. */
export type ThreadFilter = "open" | "resolved" | "all";

/** The parts of a Liveblocks thread the list needs (so tests can fake one). */
export type ListedThread = {
  resolved: boolean;
  createdAt: Date;
  comments: { body?: CommentBody }[];
};

/**
 * A comment's plain text, for the list's preview and search: paragraphs
 * joined with a space; links show their text (or address), mentions
 * "@Name" (looked up in `names`, as the thread itself shows them).
 * A deleted comment has no body → "".
 *
 * Our own, because Liveblocks' stringifyCommentBody is async (it fetches
 * users' names), and the list filters on every key press. Our demo users'
 * names are known in the browser, so the lookup can be instant.
 */
export function commentText(
  body: CommentBody | undefined,
  names: readonly string[]
): string {
  if (!body) return "";
  return body.content
    .map((paragraph) =>
      paragraph.children.map((element) => inlineText(element, names)).join("")
    )
    .join(" ");
}

function inlineText(
  element: CommentBodyInlineElement,
  names: readonly string[]
): string {
  if (element.type === "mention") return `@${userName(element.id, names)}`;
  if (element.type === "link") return element.text ?? element.url;
  return element.text; // plain text (it has no type)
}

/**
 * The threads to list: those matching the filter and the search (any
 * comment containing it, ignoring case and spaces around it), newest first.
 * Mentions are searched by name (`names`), as they're shown.
 */
export function filterThreads<T extends ListedThread>(
  threads: T[],
  filter: ThreadFilter,
  query: string,
  names: readonly string[]
): T[] {
  const search = query.trim().toLowerCase();
  return threads
    .filter((thread) => {
      if (filter === "open" && thread.resolved) return false;
      if (filter === "resolved" && !thread.resolved) return false;
      if (!search) return true;
      return thread.comments.some((comment) =>
        commentText(comment.body, names).toLowerCase().includes(search)
      );
    })
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

/**
 * What the list says when nothing is shown: the search found nothing, the
 * filter hides everything, or there are no comments at all.
 */
export function emptyListText(
  filter: ThreadFilter,
  query: string,
  hasThreads: boolean
): string {
  if (query.trim()) return `No comments match "${query.trim()}".`;
  if (filter === "resolved") return "No resolved comments.";
  if (filter === "open" && hasThreads) return "No open comments.";
  return "No comments yet. Click the image to add one.";
}
