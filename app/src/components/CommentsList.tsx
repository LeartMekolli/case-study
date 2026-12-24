import { ThreadData } from "@liveblocks/client";
import { memo, useMemo, useState } from "react";
import { NAMES } from "../database";
import { emptyListText, filterThreads, ThreadFilter } from "../lib/threadList";
import { ThreadRow } from "./ThreadRow";

const FILTERS: { value: ThreadFilter; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "resolved", label: "Resolved" },
  { value: "all", label: "All" },
];

/**
 * The list of threads, with the Open / Resolved / All filter and a search
 * box. Used by the sidebar on larger screens and the bottom panel on
 * phones. The filter belongs to the parent (a link to a resolved comment
 * switches it to All); the search is kept here.
 *
 * memo: it only redraws when its props change (threads, the open thread,
 * the filter…), not on every frame of a pan or zoom.
 */
export const CommentsList = memo(function CommentsList({
  threads,
  openThreadId,
  onSelect,
  notice,
  filter,
  onFilterChange,
}: {
  threads: ThreadData[];
  // The thread open on the canvas, highlighted in the list.
  openThreadId: string | null;
  onSelect: (threadId: string) => void;
  // A message shown above the list (e.g. a link to a deleted comment).
  notice?: string;
  filter: ThreadFilter;
  onFilterChange: (filter: ThreadFilter) => void;
}) {
  const [query, setQuery] = useState("");
  const shown = useMemo(
    () => filterThreads(threads, filter, query, NAMES),
    [threads, filter, query]
  );

  return (
    <div className="comments-list">
      <div className="comments-filters" role="group" aria-label="Show">
        {FILTERS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => onFilterChange(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <input
        className="comments-search"
        type="search"
        placeholder="Search comments"
        aria-label="Search comments"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {notice && (
        <p className="comments-notice" role="status">
          {notice}
        </p>
      )}
      {shown.length > 0 ? (
        <ul className="comments-rows">
          {shown.map((thread) => (
            <ThreadRow
              key={thread.id}
              thread={thread}
              active={thread.id === openThreadId}
              onSelect={onSelect}
            />
          ))}
        </ul>
      ) : (
        <p className="comments-empty">
          {emptyListText(filter, query, threads.length > 0)}
        </p>
      )}
    </div>
  );
});
