import { CommentBody, CommentBodyInlineElement } from "@liveblocks/client";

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
 * joined with a space; links show their text (or address), mentions "@id".
 * A deleted comment has no body → "".
 *
 * Our own, because Liveblocks' stringifyCommentBody is async (it looks up
 * users' names), and the list filters on every key press.
 */
export function commentText(body: CommentBody | undefined): string {
  if (!body) return "";
  return body.content
    .map((paragraph) => paragraph.children.map(inlineText).join(""))
    .join(" ");
}

function inlineText(element: CommentBodyInlineElement): string {
  if (!("type" in element)) return element.text; // plain text has no type
  if (element.type === "link") return element.text ?? element.url;
  return `@${element.id}`; // a mention
}

/**
 * The threads to list: those matching the filter and the search (any
 * comment containing it, ignoring case and spaces around it), newest first.
 */
export function filterThreads<T extends ListedThread>(
  threads: T[],
  filter: ThreadFilter,
  query: string
): T[] {
  const search = query.trim().toLowerCase();
  return threads
    .filter((thread) => {
      if (filter === "open" && thread.resolved) return false;
      if (filter === "resolved" && !thread.resolved) return false;
      if (!search) return true;
      return thread.comments.some((comment) =>
        commentText(comment.body).toLowerCase().includes(search)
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

/** The page's address with `?thread=` set to this thread (other params kept). */
export function threadLink(url: string, threadId: string): string {
  const link = new URL(url);
  link.searchParams.set("thread", threadId);
  return link.toString();
}

/**
 * The filter to show a linked thread's row: kept if it already shows the
 * thread, otherwise All.
 */
export function filterForLink(
  current: ThreadFilter,
  resolved: boolean
): ThreadFilter {
  if (current === "open" && resolved) return "all";
  if (current === "resolved" && !resolved) return "all";
  return current;
}
