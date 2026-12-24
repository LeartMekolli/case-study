/*
 * Links to a comment (`?thread=…`): the copy-link button makes them
 * (ThreadRow), useThreadLink opens them.
 */
import { ThreadFilter } from "./threadList";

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
