# Task 11 — Improvements: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show who's online and their live cursors, show where others are writing a new comment, make the zoom buttons glide, and add a comments sidebar that flies to a comment and can link to one.

**Architecture:**
- Cursors and "writing" spots are shared through Liveblocks presence as 0–1 fractions of the image (like pins) and drawn with the existing `imageToScreen`.
- Every glide (buttons, fly-to) is our own frame-by-frame view update: pure `easeOutCubic` + `viewBetween`, a `"set"` action in `viewReducer`, and a small `useAnimatedView` hook that `useViewport` uses.
- The sidebar is a slot next to the canvas inside `CanvasViewport`, so it shares the selection and `flyTo` through `CanvasContext`. `RoomProvider` moves up in `page.tsx` to wrap the canvas and the sidebar (it doesn't suspend, so the image still draws first).

> **Changed while building** (details in `00-design.md`, Task 11, "Found while building"):
> - `CanvasContext` also shares `phone` (from the window's width, not the canvas's), because the open sidebar can make a laptop's canvas narrower than 640px. `CommentsCanvas` and the list use it instead of `isPhone(area.width)`.
> - The `"fit"` action was removed from `viewReducer`: Fit glides to `DEFAULT_VIEW` through `"set"`.
> - `emptyListText(filter, query, hasThreads)` in `lib/threadList.ts` (tested) picks the empty-state copy, including a new "No open comments.".
> - On phones, opening the list closes an open thread (`CommentsSidebar`), the reverse of Task 6 step 2.
> - A link waits for its thread (`pendingLink` in `CommentsSidebar`) instead of being checked once: a link opened just after the comment was written can load before the comment does.
> - `ThreadRow` uses the non-suspense `useUser` from `@liveblocks/react`, so rows don't wait for users' names.
> - `linkedThread` was dropped after the review: the link hook (`useThreadLink`) just looks the thread up, so a "none/found/missing" answer was a second way of asking the same thing.

**Tech Stack:** React 19, TypeScript strict, Liveblocks 3.23 (`useOthers`, `useSelf`, `useUpdateMyPresence`, `useUser`, `CommentPin`, `Timestamp` from `@liveblocks/react-ui/primitives`), Vitest.

**Spec:** `docs/plans/00-design.md` (section "Task 11 — Improvements").

## Global Constraints

- Run commands from `app/`. TypeScript strict, no `any`. Logic in pure functions with unit tests.
- **Never commit or push.** At each commit step, show the user the exact commands and **wait until they've committed before starting the next task**, so every commit takes whole files (no `git add -p`).
- Commit messages: one line, lowercase, `feat:` / `fix:` / `docs:` prefix, like the existing history. No body.
- Manual checks run in a throwaway room: `http://localhost:3000/?exampleId=claude-test`. Two windows = two users.
- After every task: `npx vitest run` passes (79 existing tests plus new ones) and `npx tsc --noEmit` prints nothing.
- Exact values: presence `throttle={16}`; `GLIDE_MS = 250`; sidebar width `320px`; `WIDE_BREAKPOINT = 1024` (sidebar open at the start at ≥ 1024px); avatars: up to 3, then `+N`.
- Exact copy: `Comments (N)` (N = open threads), title `Comments`, close button `aria-label="Close comments"`, filters `Open` / `Resolved` / `All`, search placeholder `Search comments`, `No comments yet. Click the image to add one.`, `No resolved comments.`, `No comments match "…".`, `That comment no longer exists.`, `Link copied`, `Couldn't copy the link`, `Loading comments…`.
- Nothing that works today may change: pan only from the image, tap rules, pinch, the flip, the phone panel, error banners.
- **Before Task 1**, show the user this commit (the design and this plan):
  ```bash
  git add docs/plans/00-design.md docs/plans/11-improvements.md
  git commit -m "docs: add task 11 (improvements) design and plan"
  ```

## Review Focus

1. **Two windows with different sizes and zoom:** a cursor over a detail of the image sits on that same detail in the other window. Task 1, manual check 2.
2. **Drag, wheel or pinch during a glide:** the glide stops at once and the image follows the gesture, with no jump back. Task 3, manual check 3.
3. **Phones, tapping a row in the list:** the thread opens in the panel and the pin glides to above it, without stopping halfway. Task 6, manual check 2.
4. **A link to a resolved thread while the filter is "Open":** the thread still opens, and its row is visible (the filter switches to "All"). Task 7, test `filterForLink` + manual check 3.
5. **Someone closes their tab or goes offline:** their cursor, avatar and "writing" pin disappear in the other window (no ghost cursor). Tasks 1 and 2, manual checks.

---

### Task 1: Who's online and live cursors

**Files:**
- Create: `app/src/lib/presence.ts`, `app/src/lib/presence.test.ts`
- Create: `app/src/hooks/useShareCursor.ts`, `app/src/components/LiveCursors.tsx`, `app/src/components/Avatars.tsx`, `app/src/components/TopBar.tsx`
- Modify: `app/liveblocks.config.ts`, `app/src/app/Providers.tsx`, `app/src/app/page.tsx`, `app/src/components/CanvasViewport.tsx`, `app/src/components/CanvasContext.tsx`, `app/src/hooks/useCanvasGestures.ts` (INTERACTIVE), `app/src/styles/globals.css`, `CLAUDE.md`

**Interfaces:**
- Consumes: `Spot`, `imageToScreen` (`lib/anchor.ts`), `Rect`, `Point` (`lib/viewport.ts`).
- Produces:
  ```ts
  // lib/presence.ts
  export const CURSOR_COLORS: readonly string[]; // 8 colours
  export function cursorSpot(point: Point, rect: Rect): Spot | null;
  export function isCursor(value: unknown): value is Spot;
  export function cursorColor(connectionId: number): string;
  // liveblocks.config.ts
  Presence: { cursor: { x: number; y: number } | null; writingAt: { x: number; y: number } | null };
  // CanvasContext: new field
  canvasElement: HTMLDivElement | null;
  // components/TopBar.tsx: top-right bar; Task 4 adds the comments button to it
  export function TopBar(): JSX.Element;
  ```

- [x] **Step 1: Write the failing tests** in `presence.test.ts`:

```ts
const rect = { x: 100, y: 50, width: 1000, height: 800 };

it("cursorSpot: a point on the image → its fractions", () => {
  expect(cursorSpot({ x: 600, y: 250 }, rect)).toEqual({ x: 0.5, y: 0.25 });
});
it("cursorSpot: a point next to the image → fractions outside 0–1", () => {
  expect(cursorSpot({ x: 50, y: 250 }, rect)).toEqual({ x: -0.05, y: 0.25 });
});
it("cursorSpot: an image with no size → null", () => {
  expect(cursorSpot({ x: 0, y: 0 }, { ...rect, width: 0 })).toBeNull();
});
it("isCursor: accepts finite numbers, also outside 0–1", () => {
  expect(isCursor({ x: 0.5, y: 0.2 })).toBe(true);
  expect(isCursor({ x: -0.1, y: 1.3 })).toBe(true);
});
it("isCursor: rejects anything else", () => {
  for (const bad of [null, undefined, {}, { x: "1", y: 0 }, { x: NaN, y: 0 }, { x: Infinity, y: 0 }]) {
    expect(isCursor(bad)).toBe(false);
  }
});
it("cursorColor: the same connection always gets the same colour, cycling the palette", () => {
  expect(cursorColor(3)).toBe(CURSOR_COLORS[3]);
  expect(cursorColor(3 + CURSOR_COLORS.length)).toBe(CURSOR_COLORS[3]);
  expect(cursorColor(1)).not.toBe(cursorColor(2));
});
```

- [x] **Step 2: Run** `npx vitest run src/lib/presence.test.ts`. Expected: FAIL, the module doesn't exist.

- [x] **Step 3: Implement `lib/presence.ts`.** `cursorSpot` is `screenToImage` without the 0–1 check. `isCursor` checks `Number.isFinite` on `x` and `y`. `cursorColor` = `CURSOR_COLORS[connectionId % length]`.

- [x] **Step 4: Run** `npx vitest run src/lib/presence.test.ts`. Expected: PASS.

- [x] **Step 5: Presence setup.**
  - `liveblocks.config.ts`: add the `Presence` type above, with a comment that both are image fractions, like thread metadata.
  - `Providers.tsx`: `throttle={16}` on `LiveblocksProvider`, with a comment (presence is sent every 100ms by default; cursors jump).
  - `page.tsx`: move `RoomProvider` up so it wraps `CanvasViewport`, with `initialPresence={{ cursor: null, writingAt: null }}`. Keep `ConnectionBanner`, the `ErrorBoundary` and `ClientSideSuspense` where they are, inside `CanvasViewport`'s children. Update the comment: `RoomProvider` doesn't wait for anything (checked, see the design), so the image still draws first.

- [x] **Step 6: Share the canvas element.** In `CanvasViewport`, keep the element in state (`useState<HTMLDivElement | null>`), merge `setElement` into the existing ref with `useMergedRef`, and add `canvasElement` to the context value and the `CanvasState` type (comment: the cursor layer listens to pointer moves on it, without re-rendering the canvas).

- [x] **Step 7: `useShareCursor(element, rect)`.** Adds `pointermove` and `pointerleave` listeners to `element`. On move (not `pointerType === "touch"`): `updateMyPresence({ cursor: cursorSpot(point in canvas coordinates, rect) })`, with `rect` read from a ref so the listeners aren't re-attached on every pan. On leave: `{ cursor: null }`.

- [x] **Step 8: `LiveCursors`.** `useOthers()`; for each other user whose `presence.cursor` passes `isCursor`: an arrow (inline SVG) and their `info.name` in a label, coloured `cursorColor(connectionId)`, at `imageToScreen(cursor, rect)` with `transform: translate(…)`. It calls `useShareCursor(canvasElement, rect)`. Returns null until `rect` is known. CSS: `.live-cursors` is `position: absolute; inset: 0; pointer-events: none`, above the pins.

- [x] **Step 9: `Avatars` and `TopBar`.** `Avatars`: `useSelf` + `useOthers`, you first, up to 3 avatars (`info.avatar`, `title={info.name}`), then `+N` for the rest. `TopBar`: a `.top-bar` div, absolute top-right of the canvas, holding `Avatars`. Add `.top-bar` to `INTERACTIVE` in `useCanvasGestures` (a press on it must not pan or tap). Render `<TopBar />` and `<LiveCursors />` next to `<CommentsCanvas />` inside the existing `ClientSideSuspense` in `page.tsx`.

- [x] **Step 10: `CLAUDE.md`:** add "**Live cursors are shared as 0–1 fractions of the image** (presence `cursor`, like pins), sent every 16ms; phones don't share one." and change the "Image renders independently of Liveblocks" line to add "(`RoomProvider` wraps the canvas but doesn't suspend; only the `ClientSideSuspense` parts wait)".

- [x] **Step 11: Verify.** `npx vitest run` and `npx tsc --noEmit` are clean. Then:
  1. Two windows: each shows both avatars top right; hovering one shows the name.
  2. Window A 1440×900 at 100%, window B 800×700 zoomed to 250% and panned: moving A's mouse over a detail of the image puts A's cursor on that detail in B (Review Focus 1).
  3. Moving A's mouse off the window removes A's cursor in B. Closing A removes its cursor and avatar in B (Review Focus 5).
  4. Phone viewport (B): sees A's cursor; tapping and panning in B never shows a cursor in A.
  5. Pressing the avatars doesn't pan or open a comment box. Everything else works as before.

- [x] **Step 12: Commit** (show the user, then wait):
```bash
git add app/src/lib/presence.ts app/src/lib/presence.test.ts app/src/hooks/useShareCursor.ts app/src/components/LiveCursors.tsx app/src/components/Avatars.tsx app/src/components/TopBar.tsx app/liveblocks.config.ts app/src/app/Providers.tsx app/src/app/page.tsx app/src/components/CanvasViewport.tsx app/src/components/CanvasContext.tsx app/src/hooks/useCanvasGestures.ts app/src/styles/globals.css CLAUDE.md
git commit -m "feat: show who's online and their live cursors"
```

---

### Task 2: "Writing here" pins

**Files:**
- Create: `app/src/components/WritingPins.tsx`
- Modify: `app/src/components/CommentsCanvas.tsx`, `app/src/app/page.tsx`, `app/src/styles/globals.css`

**Interfaces:**
- Consumes: `isCursor` (Task 1), `Presence.writingAt` (Task 1), `Selection` (`lib/selection.ts`).

- [x] **Step 1: Share the spot.** In `CommentsCanvas`, an effect: `updateMyPresence({ writingAt: selection?.kind === "new" ? selection.spot : null })` whenever the selection changes. Comment: only new comments; a reply's pin is already on screen.

- [x] **Step 2: `WritingPins`.** For each other user whose `presence.writingAt` passes `isCursor`: a Liveblocks `CommentPin` (`userId={other.id}`, `corner="top-left"`, `className="comment-pin writing-pin"`) at `imageToScreen(writingAt, rect)`. Not clickable (`pointer-events: none`). CSS: `.writing-pin { opacity: 0.5 }`. Render it in `page.tsx` next to `LiveCursors`.

- [x] **Step 3: Verify.** Tests and `tsc` clean. Two windows:
  1. A clicks the image: B sees a faded pin with A's avatar at that spot, on desktop and phone.
  2. A sends or presses Esc: B's faded pin goes; after sending, the real pin shows instead.
  3. A replies to a thread: no faded pin in B.
  4. A closes the window with the box open: B's faded pin goes (Review Focus 5).

- [x] **Step 4: Commit** (show the user, then wait):
```bash
git add app/src/components/WritingPins.tsx app/src/components/CommentsCanvas.tsx app/src/app/page.tsx app/src/styles/globals.css
git commit -m "feat: show where others are writing a new comment"
```

---

### Task 3: Gliding zoom buttons

**Files:**
- Create: `app/src/lib/animation.ts`, `app/src/lib/animation.test.ts`, `app/src/hooks/useAnimatedView.ts`
- Modify: `app/src/lib/viewReducer.ts`, `app/src/lib/viewReducer.test.ts`, `app/src/hooks/useViewport.ts`, `CLAUDE.md`

**Interfaces:**
- Consumes: `View`, `Size` (`lib/viewport.ts`), `viewReducer`.
- Produces:
  ```ts
  // lib/animation.ts
  export const GLIDE_MS = 250;
  export function easeOutCubic(t: number): number;
  export function viewBetween(from: View, to: View, t: number): View;
  // lib/viewReducer.ts: new action
  | { type: "set"; view: View; container: Size; image: Size }
  // hooks/useAnimatedView.ts
  export function useAnimatedView(apply: (view: View) => void): {
    glide: (from: View, to: View) => void; // jumps straight to `to` with prefers-reduced-motion
    stop: () => void;
    target: () => View | null; // where the running glide is heading, null if none
  };
  // useViewport keeps its return shape; zoomIn, zoomOut and fit now glide.
  ```

- [x] **Step 1: Write the failing tests** in `animation.test.ts` and `viewReducer.test.ts`:

```ts
it("easeOutCubic: starts at 0, ends at 1, fast at first", () => {
  expect(easeOutCubic(0)).toBe(0);
  expect(easeOutCubic(1)).toBe(1);
  expect(easeOutCubic(0.5)).toBe(0.875);
});
it("viewBetween: the start at 0, the end at 1, halfway at 0.5", () => {
  const from = { zoom: 1, panX: 0, panY: 0 }, to = { zoom: 2, panX: 100, panY: -50 };
  expect(viewBetween(from, to, 0)).toEqual(from);
  expect(viewBetween(from, to, 1)).toEqual(to);
  expect(viewBetween(from, to, 0.5)).toEqual({ zoom: 1.5, panX: 50, panY: -25 });
});
it("viewBetween: a zoom around the centre keeps the centre still all the way", () => {
  // zoomAt ×2 around the centre doubles the pan, so pan ÷ zoom stays the same.
  const from = { zoom: 1, panX: 40, panY: -20 }, to = { zoom: 2, panX: 80, panY: -40 };
  const mid = viewBetween(from, to, 0.3);
  expect(mid.panX / mid.zoom).toBeCloseTo(40);
  expect(mid.panY / mid.zoom).toBeCloseTo(-20);
});
// viewReducer.test.ts (container 1064×864, image 2000×1600 as in the file)
it("set: replaces the view, within the pan limits", () => {
  expect(viewReducer(DEFAULT_VIEW, { type: "set", view: { zoom: 2, panX: 10, panY: 5 }, container, image }))
    .toEqual({ zoom: 2, panX: 10, panY: 5 });
  expect(viewReducer(DEFAULT_VIEW, { type: "set", view: { zoom: 1, panX: 5000, panY: 0 }, container, image }).panX)
    .toBe(952);
});
```

- [x] **Step 2: Run** `npx vitest run src/lib/animation.test.ts src/lib/viewReducer.test.ts`. Expected: FAIL.

- [x] **Step 3: Implement** `lib/animation.ts` (`easeOutCubic(t) = 1 − (1 − t)³`; `viewBetween` moves zoom, panX and panY each in a straight line) and the `"set"` action (`clampPan(action.view, container, image)`).

- [x] **Step 4: Run** the same tests. Expected: PASS.

- [x] **Step 5: `useAnimatedView(apply)`.** `glide` records the start time and `from`/`to`, then each `requestAnimationFrame` calls `apply(viewBetween(from, to, easeOutCubic(elapsed / GLIDE_MS)))` until `elapsed ≥ GLIDE_MS` (last frame applies `to`). A new `glide` replaces the running one. `stop` cancels the frame. `window.matchMedia("(prefers-reduced-motion: reduce)").matches` → `apply(to)` at once. Cancels on unmount.

- [x] **Step 6: Use it in `useViewport`.** `apply` dispatches `"set"` (with `container` and `image`; skipped while `container` is null). `zoomIn` / `zoomOut`: the target is `viewReducer(target() ?? view, { type: "zoomAt", … around the centre })`, so three quick clicks are three steps; then `glide(view, target)`. `fit`: `glide(view, DEFAULT_VIEW)`. `panBy`, `zoomAt` (wheel), `startPinch` and `pinch` call `stop()` first.

- [x] **Step 7: `CLAUDE.md`:** add "**Glides are our own** (`requestAnimationFrame` + pure `easeOutCubic`/`viewBetween`, 250ms), so pins follow every frame; any drag, wheel or pinch stops one; reduced motion jumps."

- [x] **Step 8: Verify.** Tests and `tsc` clean. Then:
  1. `+`, `−` and `Fit` glide (about a quarter of a second) and pins stay on their spots throughout.
  2. Click `+` three times quickly: it ends three steps in (195%), not one.
  3. Click `Fit` and start dragging the image mid-glide: the image follows the drag at once, no jump back (Review Focus 2). Same with the wheel, and with a pinch on a phone viewport.
  4. With reduced motion on (Playwright `reducedMotion: "reduce"`), the buttons jump.

- [x] **Step 9: Commit** (show the user, then wait):
```bash
git add app/src/lib/animation.ts app/src/lib/animation.test.ts app/src/hooks/useAnimatedView.ts app/src/lib/viewReducer.ts app/src/lib/viewReducer.test.ts app/src/hooks/useViewport.ts CLAUDE.md
git commit -m "feat: glide the zoom buttons instead of jumping"
```

---

### Task 4: Comments sidebar (desktop)

**Files:**
- Create: `app/src/lib/threadList.ts`, `app/src/lib/threadList.test.ts`
- Create: `app/src/components/CommentsSidebar.tsx`, `app/src/components/CommentsList.tsx`, `app/src/components/ThreadRow.tsx`, `app/src/components/CommentsButton.tsx`
- Modify: `app/src/lib/breakpoint.ts`, `app/src/lib/breakpoint.test.ts`, `app/src/components/CanvasViewport.tsx`, `app/src/components/CanvasContext.tsx`, `app/src/components/TopBar.tsx`, `app/src/app/page.tsx`, `app/src/styles/globals.css`, `CLAUDE.md`

**Interfaces:**
- Consumes: `TopBar` (Task 1), `useCanvas()`.
- Produces:
  ```ts
  // lib/breakpoint.ts
  export const WIDE_BREAKPOINT = 1024;
  export function isWide(width: number): boolean; // width >= 1024
  // lib/threadList.ts
  export type ThreadFilter = "open" | "resolved" | "all";
  export type ListedThread = { resolved: boolean; createdAt: Date; comments: { body?: CommentBody }[] };
  export function commentText(body: CommentBody | undefined): string;
  export function filterThreads<T extends ListedThread>(threads: T[], filter: ThreadFilter, query: string): T[];
  // CanvasContext: new fields
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  // CanvasViewport: new prop
  sidebar?: ReactNode; // drawn next to the canvas, inside the same CanvasProvider
  // components/CommentsList.tsx: the list itself, used by the desktop sidebar and (Task 6) the phone panel
  export function CommentsList(props: { onSelect: (threadId: string) => void; notice?: string; filter: ThreadFilter; onFilterChange: (f: ThreadFilter) => void }): JSX.Element;
  ```

- [x] **Step 1: Write the failing tests** in `threadList.test.ts` and `breakpoint.test.ts`:

```ts
const body = (...texts: string[]): CommentBody => ({
  version: 1,
  content: texts.map((text) => ({ type: "paragraph", children: [{ text }] })),
});
const thread = (resolved: boolean, day: number, ...texts: string[]) => ({
  resolved, createdAt: new Date(2026, 11, day), comments: texts.map((t) => ({ body: body(t) })),
});
const a = thread(false, 1, "Logo too small", "Agreed");
const b = thread(true, 2, "Fix this chart");
const c = thread(false, 3, "Wrong colour");

it("commentText: joins paragraphs, links and mentions as plain text", () => {
  expect(commentText({ version: 1, content: [
    { type: "paragraph", children: [{ text: "See " }, { type: "link", url: "https://x.io" }] },
    { type: "paragraph", children: [{ type: "mention", kind: "user", id: "user-1" }] },
  ] })).toBe("See https://x.io @user-1");
});
it("commentText: a deleted comment (no body) → empty", () => {
  expect(commentText(undefined)).toBe("");
});
it("filterThreads: open / resolved / all, newest first", () => {
  expect(filterThreads([a, b, c], "open", "")).toEqual([c, a]);
  expect(filterThreads([a, b, c], "resolved", "")).toEqual([b]);
  expect(filterThreads([a, b, c], "all", "")).toEqual([c, b, a]);
});
it("filterThreads: search matches any comment, ignoring case and spaces around", () => {
  expect(filterThreads([a, b, c], "all", "  AGREED ")).toEqual([a]);
  expect(filterThreads([a, b, c], "all", "nothing")).toEqual([]);
});
it("isWide: 1024px and up", () => {
  expect(isWide(1024)).toBe(true);
  expect(isWide(1023)).toBe(false);
});
```

- [x] **Step 2: Run** `npx vitest run src/lib/threadList.test.ts src/lib/breakpoint.test.ts`. Expected: FAIL.

- [x] **Step 3: Implement** `isWide` and `lib/threadList.ts`. `commentText`: paragraphs joined with a space; text → `text`, link → `text ?? url`, mention → `@` + `id`. (Comment: Liveblocks' `stringifyCommentBody` is async.)

- [x] **Step 4: Run** the same tests. Expected: PASS.

- [x] **Step 5: The slot and the open state.** `CanvasViewport`:
  - Wrap the canvas in `<div className="app-layout">` and render `sidebar` after the canvas div, both inside `CanvasProvider`.
  - `const [sidebarOpen, setSidebarOpen] = useState(false)`, plus a `useLayoutEffect` on mount that sets it to `isWide(window.innerWidth)` (before the first paint, so the image doesn't shrink visibly). Add both to the context and to `CanvasState`.
  - CSS: `.app-layout { display: flex; width: 100vw; height: 100dvh }`; `.canvas-viewport` becomes `flex: 1; min-width: 0; height: 100%` (instead of `100vw` / `100dvh`); `.comments-sidebar { width: 320px; flex-shrink: 0; overflow-y: auto }` with a left border, light and dark.

- [x] **Step 6: The components.**
  - `CommentsButton` (in `TopBar`, after `Avatars`): `Comments (N)`, N = unresolved threads; toggles `sidebarOpen`.
  - `CommentsList`: `useThreads()` (valid spots only, like `CommentsCanvas`), the `Open` / `Resolved` / `All` buttons (`filter` and `onFilterChange` come from the parent; Task 7 changes the filter for links), the search box (its own state), the `notice` if given, then `filterThreads(…)` as `ThreadRow`s, or the matching empty-state copy.
  - `ThreadRow`: a `<button>` with the first comment's author (`useUser(userId)`: avatar and name), `<Timestamp date={thread.createdAt} />`, `commentText` of the first comment (two lines max, CSS `line-clamp`), `N replies` when there are any, ✓ when resolved, and `aria-current` / a highlight when it's the open thread. Clicking calls `onSelect(thread.id)`.
  - `CommentsSidebar` (always mounted): on desktop (not `isPhone(area.width)`), while `sidebarOpen`, an `<aside className="lb-root comments-sidebar">` with the title, the × (`aria-label="Close comments"`, closes it) and `CommentsList`. For now `onSelect` = `select({ kind: "thread", id })`; Task 5 adds the fly-to. On phones it renders nothing yet (Task 6).

- [x] **Step 7: Wire it up** in `page.tsx`: `sidebar={…}` with its own `ErrorBoundary` (same `onError`, so a crash shows the existing banner) and `ClientSideSuspense` (fallback: the aside with `Loading comments…`, only while `sidebarOpen` on desktop) around `<CommentsSidebar />`.

- [x] **Step 8: `CLAUDE.md`:** add "**Comments sidebar docked on the right** (the canvas narrows, zoom and pan kept as on any resize), open at the start on screens ≥ 1024px; phones show the list in the bottom panel."

- [x] **Step 9: Verify.** Tests and `tsc` clean. Then:
  1. 1440×900: the sidebar is open at the start; 900×700: closed. The button and × open and close it; the image refits, and zoom and pan are kept.
  2. Rows show avatar, name, time, text, replies and ✓; filters and search work, with the right empty-state copy for each.
  3. Clicking a row opens that thread's popup (no glide yet); the row is highlighted. Adding or resolving a comment in another window updates the list live.
  4. Pans, taps, wheel, the zoom bar and the connection banner behave as before with the sidebar open.

- [x] **Step 10: Commit** (show the user, then wait):
```bash
git add app/src/lib/threadList.ts app/src/lib/threadList.test.ts app/src/lib/breakpoint.ts app/src/lib/breakpoint.test.ts app/src/components/CommentsSidebar.tsx app/src/components/CommentsList.tsx app/src/components/ThreadRow.tsx app/src/components/CommentsButton.tsx app/src/components/CanvasViewport.tsx app/src/components/CanvasContext.tsx app/src/components/TopBar.tsx app/src/app/page.tsx app/src/styles/globals.css CLAUDE.md
git commit -m "feat: add a comments sidebar"
```

---

### Task 5: Fly to a comment

**Files:**
- Create: `app/src/lib/flyTo.ts`, `app/src/lib/flyTo.test.ts`
- Modify: `app/src/hooks/useViewport.ts`, `app/src/components/CanvasViewport.tsx`, `app/src/components/CanvasContext.tsx`, `app/src/components/CommentsSidebar.tsx`

**Interfaces:**
- Consumes: `useAnimatedView` / `glide` (Task 3), `getImageRect`, `clampPan`, `imageToScreen`.
- Produces:
  ```ts
  // lib/flyTo.ts
  export function viewShowing(spot: Spot, target: Point, view: View, container: Size, image: Size): View;
  export function flyTarget(area: Size, phone: boolean): Point; // centre; phones: middle of the top half
  // useViewport: new return value; CanvasContext: new field
  flyTo: (spot: Spot, target: Point) => void;
  ```

- [x] **Step 1: Write the failing tests** in `flyTo.test.ts`:

```ts
// Fitted (padding 32): drawn 1000×800 at (32, 32).
const container = { width: 1064, height: 864 };
const image = { width: 2000, height: 1600 };
const centre = { x: 532, y: 432 };

it("viewShowing: pans so the spot lands on the target, keeping the zoom", () => {
  expect(viewShowing({ x: 0.75, y: 0.5 }, centre, DEFAULT_VIEW, container, image))
    .toEqual({ zoom: 1, panX: -250, panY: 0 });
});
it("viewShowing: works when zoomed in", () => {
  const view = { zoom: 2, panX: 0, panY: 0 };
  const shown = viewShowing({ x: 0.75, y: 0.5 }, centre, view, container, image);
  expect(shown).toEqual({ zoom: 2, panX: -500, panY: 0 });
  expect(imageToScreen({ x: 0.75, y: 0.5 }, getImageRect(container, image, shown))).toEqual(centre);
});
it("viewShowing: never goes past the pan limits", () => {
  expect(viewShowing({ x: 1, y: 0.5 }, { x: -5000, y: 432 }, DEFAULT_VIEW, container, image).panX).toBe(-952);
});
it("flyTarget: the centre; on phones the middle of the space above the panel", () => {
  expect(flyTarget({ width: 390, height: 844 }, false)).toEqual({ x: 195, y: 422 });
  expect(flyTarget({ width: 390, height: 844 }, true)).toEqual({ x: 195, y: 211 });
});
```

- [x] **Step 2: Run** `npx vitest run src/lib/flyTo.test.ts`. Expected: FAIL.

- [x] **Step 3: Implement** `lib/flyTo.ts`: `viewShowing` adds `target − imageToScreen(spot, getImageRect(container, image, view))` to the pan and clamps; `flyTarget` = `{ width / 2, height / 2 }`, or `height / 4` on phones (the panel covers up to the bottom half, see `revealOffset`).

- [x] **Step 4: Run** the same test. Expected: PASS.

- [x] **Step 5: `flyTo` in `useViewport`:** `glide(view, viewShowing(spot, target, view, container, image))` (skipped while `container` is null). Add it to the context.

- [x] **Step 6: Use it** in `CommentsSidebar`'s `onSelect`: find the thread's spot, `select({ kind: "thread", id })`, then `flyTo(spot, flyTarget(area, false))`.

- [x] **Step 7: Verify.** Tests and `tsc` clean. Then:
  1. Zoom to 250%, pan so a pin is off screen, click its row: the image glides (zoom stays 250%) until the pin is in the middle, and its popup opens and follows the pin during the glide.
  2. Click another row while a thread is open: that one closes, the new one opens and glides in.
  3. A pin near the image's edge: the glide stops at the pan limit and the pin is still visible.

- [x] **Step 8: Commit** (show the user, then wait):
```bash
git add app/src/lib/flyTo.ts app/src/lib/flyTo.test.ts app/src/hooks/useViewport.ts app/src/components/CanvasViewport.tsx app/src/components/CanvasContext.tsx app/src/components/CommentsSidebar.tsx
git commit -m "feat: fly to a comment from the sidebar"
```

---

### Task 6: Comments list on phones

**Files:**
- Modify: `app/src/lib/selection.ts`, `app/src/hooks/useRevealPin.ts`, `app/src/components/CommentsSidebar.tsx`, `app/src/components/CommentsCanvas.tsx`, `app/src/styles/globals.css`

**Interfaces:**
- Consumes: `CommentsList` (Task 4), `flyTo` / `flyTarget` (Task 5).
- Produces: the thread selection gets an optional flag:
  ```ts
  | { kind: "thread"; id: string; error?: string; fromList?: boolean }
  ```

- [x] **Step 1: The phone panel.** In `CommentsSidebar`, on phones while `sidebarOpen`: `createPortal` into `<body>` an `<aside className="lb-root comment-panel">` with the × and `CommentsList` (same pattern and CSS class as `CommentPanel`, so it's outside the canvas's touch handling). `onSelect` on phones: `setSidebarOpen(false)`, `select({ kind: "thread", id, fromList: true })`, `flyTo(spot, flyTarget(area, true))`.

- [x] **Step 2: Never two panels at once.** In `CommentsCanvas`, on phones: when the selection becomes non-null, `setSidebarOpen(false)` (a tap on the image or a pin closes the list).

- [x] **Step 3: Skip the reveal slide after a fly-to.** In `useRevealPin`: if `selection.kind === "thread" && selection.fromList`, mark it revealed and return (comment: the glide already puts the pin above the panel; the slide is a pan, which would stop the glide).

- [x] **Step 4: Verify** on a phone viewport. Tests and `tsc` clean. Then:
  1. `Comments` opens the list in the bottom panel; × and Esc close it.
  2. Zoom in, pan a pin off screen, tap its row: the list closes, the pin glides to above the panel without stopping halfway, and its thread opens in the panel (Review Focus 3).
  3. With the list open, tap the image: the list closes and the comment box opens.
  4. Opening a thread by tapping a pin still slides the pin above the panel, as before.

- [x] **Step 5: Commit** (show the user, then wait):
```bash
git add app/src/lib/selection.ts app/src/hooks/useRevealPin.ts app/src/components/CommentsSidebar.tsx app/src/components/CommentsCanvas.tsx app/src/styles/globals.css
git commit -m "feat: show the comments list in the bottom panel on phones"
```

---

### Task 7: Links to a comment

**Files:**
- Modify: `app/src/lib/threadList.ts`, `app/src/lib/threadList.test.ts`, `app/src/components/ThreadRow.tsx`, `app/src/components/CommentsSidebar.tsx`, `app/src/styles/globals.css`, `CLAUDE.md`

**Interfaces:**
- Consumes: `flyTo` / `flyTarget` (Task 5), `CommentsList`'s `notice` and `filter` props (Task 4).
- Produces:
  ```ts
  // lib/threadList.ts
  export function threadLink(url: string, threadId: string): string;
  export function linkedThread(param: string | null, threadIds: string[]): "none" | "found" | "missing";
  export function filterForLink(current: ThreadFilter, resolved: boolean): ThreadFilter;
  ```

- [x] **Step 1: Write the failing tests** in `threadList.test.ts`:

```ts
it("threadLink: adds the thread to the address, keeping the room", () => {
  expect(threadLink("http://localhost:3000/?exampleId=test", "th_1"))
    .toBe("http://localhost:3000/?exampleId=test&thread=th_1");
});
it("threadLink: replaces an earlier thread", () => {
  expect(threadLink("http://localhost:3000/?thread=th_old", "th_1"))
    .toBe("http://localhost:3000/?thread=th_1");
});
it("linkedThread: none, found or missing", () => {
  expect(linkedThread(null, ["th_1"])).toBe("none");
  expect(linkedThread("", ["th_1"])).toBe("none");
  expect(linkedThread("th_1", ["th_1"])).toBe("found");
  expect(linkedThread("th_x", ["th_1"])).toBe("missing");
});
it("filterForLink: a resolved thread hidden by 'Open' switches to 'All'", () => {
  expect(filterForLink("open", true)).toBe("all");
  expect(filterForLink("open", false)).toBe("open");
  expect(filterForLink("resolved", false)).toBe("all");
  expect(filterForLink("all", true)).toBe("all");
});
```

- [x] **Step 2: Run** `npx vitest run src/lib/threadList.test.ts`. Expected: FAIL.

- [x] **Step 3: Implement** the three functions (`threadLink` with `new URL(url)` and `searchParams.set("thread", id)`).

- [x] **Step 4: Run** the same test. Expected: PASS.

- [x] **Step 5: Copy link.** In `ThreadRow`, a small link button next to the row's main button (not inside it): `navigator.clipboard.writeText(threadLink(location.href, thread.id))`, then `Link copied` for 2s; if it throws or `navigator.clipboard` is missing, `Couldn't copy the link`.

- [x] **Step 6: Open a link.** In `CommentsSidebar` (always mounted), once, when `area` and `rect` are known: `linkedThread(useSearchParams().get("thread"), threadIds)`.
  - `"found"`: set the filter with `filterForLink`; on desktop open the sidebar and fly **after** it has opened (the canvas narrows first, so the target must use the new `area`: run the fly in an effect that waits for `sidebarOpen`); on phones fly with `fromList: true` and don't open the list.
  - `"missing"`: open the sidebar (the list panel on phones) with the notice `That comment no longer exists.`
  - The address keeps `?thread=` (simplest; a reload opens it again).

- [x] **Step 7: `CLAUDE.md`:** add "**Links to a comment** (`?thread=…`) open the sidebar, fly to it and open it; a deleted one says so."

- [x] **Step 8: Verify.** Tests and `tsc` clean. Then:
  1. Copy a link, open it in a new window: the sidebar opens, the pin glides to the middle and its thread opens.
  2. Same on a phone viewport: the thread opens in the panel with the pin above it.
  3. Resolve the thread, set the filter to Open, open the link: the filter switches to All and the row is highlighted (Review Focus 4).
  4. Delete the thread, open the link: `That comment no longer exists.` in the sidebar; nothing else breaks.
  5. Copy over plain `http` on a phone (ngrok/LAN, where the clipboard API is blocked): `Couldn't copy the link`.

- [x] **Step 9: Commit** (show the user, then wait):
```bash
git add app/src/lib/threadList.ts app/src/lib/threadList.test.ts app/src/components/ThreadRow.tsx app/src/components/CommentsSidebar.tsx app/src/styles/globals.css CLAUDE.md
git commit -m "feat: copy and open links to a comment"
```

---

### After Task 7

- [x] Add a "**Found while building**" list to the Task 11 section of `00-design.md` (same style as Task 10), and a "Changed while building" box at the top of this plan if anything differed. Show the user:
```bash
git add docs/plans/00-design.md docs/plans/11-improvements.md
git commit -m "docs: note what changed while building task 11"
```

---

### Review fixes (after the full review)

**Files:** `useShareCursor.ts`, `useViewport.ts`, `useAnimatedView.ts`, `viewport.ts`, `viewReducer.ts`, `flyTo.ts`, `CanvasViewport.tsx`, `CommentsCanvas.tsx`, `CommentsSidebar.tsx`, new `useThreadLink.ts`, `CommentsList.tsx`, `ThreadRow.tsx`, `CommentsButton.tsx`, `globals.css`, docs.

- [x] **Cursor over a popup:** `useShareCursor` listens to `pointermove` on the window and shares the cursor while the point is inside the canvas's box (popups over the canvas included); outside it, leaving the window or switching tab clears it.
- [x] **The list doesn't redraw on every frame:** `flyTo` reads the view from a ref (stable while panning), `openThread` and `onClose` are `useCallback`s, `CommentsList` gets the open thread's id as a prop (not the whole context) and is `memo`ised with `useMemo` on the filtered rows; `ThreadRow` is `memo`ised.
- [x] **Fly-to during a zoom glide** starts from where that glide is heading (`heading() ?? view`, as the zoom buttons do). `useAnimatedView`'s `target()` is renamed `heading()`.
- [x] **"Writing" spot cleared on unmount** (cleanup in the `writingAt` effect).
- [x] **Fit padding goes by the screen, not the canvas:** `CanvasViewport` picks the padding from `phone` and passes it to `getImageRect`, `useViewport` (every reducer action) and `viewShowing`. `padding` is now required everywhere (`getFitScale`, `getImageRect`, `clampPan`, the reducer's actions, `viewShowing`), and `getFitPadding(container)` is removed: it went by the canvas's width, so a forgotten argument would quietly bring that bug back. Tests pass the padding explicitly.
- [x] **Loading spinner centred in the canvas** (`.loading { inset: 0 }`).
- [x] **A trackpad pinch over the sidebar doesn't zoom the page:** a non-passive `wheel` listener on the sidebar cancels `ctrlKey` wheels.
- [x] **"Unknown user"** in a row when the name can't be loaded.
- [x] **One rule for the phone's bottom panel,** where things open: `CanvasViewport`'s `select` closes the list on phones, and `setSidebarOpen(true)` closes what's open; the two effects in `CommentsSidebar` / `CommentsCanvas` go. The link logic moves into its own hook, `useThreadLink`.
- [x] **No emojis:** the button reads `Comments (N)`; the copy-link button is a small link icon (SVG); no emojis in code comments. ✓ and ✕ stay.
- [x] **The open thread's row scrolls into view** in the list (`scrollIntoView({ block: "nearest" })` in `ThreadRow`).
- [x] **Small tidy-ups:** `isCursor` → `isSharedSpot`, which also rejects spots more than 10 image sizes away; `linkedThread` dropped (the link hook just looks the thread up); the nested `useMergedRef` split into two lines; a second copy restarts the "Link copied" timer; a darker amber cursor colour; stale "no comment list" comments updated.
- [x] **One user per tab:** Liveblocks asks the sign-in route for a token twice at load (the live connection and loading the comments), and the route picked a random user each time, so one window was two people (cursor and avatar one name, comments another). `Providers.tsx` now signs in through a function that sends the tab's user, picked once and kept in `sessionStorage`; the route uses it (`userIndexFrom` in `lib/users.ts`, tested) or picks one if it's missing.
- [x] **"Name is writing…"** under the faded pin; that person's cursor is hidden while they write (it sat on the pin and covered it).
- [x] **Verify:** `npx vitest run`, `npx tsc --noEmit`, and the Task 11 browser checks again.
