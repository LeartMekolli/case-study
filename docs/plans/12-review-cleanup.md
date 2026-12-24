# Task 12 — Review Fixes and Cleanup: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix three bugs found in a full code review and remove duplicated code, without changing what the app does.

**Architecture:**
- Bugs are fixed where they start: the sign-in route checks the key before building the Liveblocks client, `useRevealPin` compares what is open rather than objects (`sameOpening`, pure and tested), and `/api/users` reads ids with a tested parser.
- Duplication moves into one place each: a hook for "threads with a valid spot" (`usePinnedThreads`), a component for "a pin at a position" (`PlacedPin`), a hook for Esc (`useEscape`), and `CommentPanel` becomes only the phone panel's frame.
- No DOM or class names change, so `globals.css` is untouched.

> **Changed while building:**
> - Task 6 (`useEscape`) was planned as a shared `BottomPanel` component for both phone panels. The comments list's frame has its own header and is a sidebar on larger screens, so a shared frame would have written that header twice. Only the Esc listener is shared; `CommentPanel` (Task 7) is the frame for threads and new comments.
> - `PlacedPin` isn't used by `WritingPins`: that one moves its wrapper (the pin and the "is writing…" label together), not the pin.
> - Before Task 5, checked that Liveblocks' `FloatingThread` wraps the pin as a Radix `Popover.Trigger asChild`. It passes only `aria-*`, `data-state`, `onClick` and a `ref`, and `PlacedPin` passes all of them on (in React 19 `ref` is a normal prop), so pins still open their threads.

**Tech Stack:** React 19, TypeScript strict, Next.js 16, Liveblocks 3.23 (`@liveblocks/node`, `CommentPin`, `Thread`, `Composer`, `useThreads`), Vitest.

**Source:** the full code review (findings #1–#3, #5–#8 and the small cleanups). Not in this task: #4 (pins over a failed image), #10 (split the context), #11 (object arguments), #12 (derive the phone panel rule), adding ESLint.

## Global Constraints

- Run commands from `app/`. TypeScript strict, no `any`. New pure functions get unit tests.
- **Never commit or push.** The user commits.
- Commit messages: one line, lowercase, `fix:` / `refactor:` / `docs:` prefix, like the existing history.
- After every task: `npx vitest run` passes and `npx tsc --noEmit` prints nothing. At the end: `npx next build` passes.
- Manual checks run in a throwaway room: `http://localhost:3000/?exampleId=test`. Phones: Chrome DevTools device mode (Cmd+Shift+M), under 640px wide.
- Nothing that works today may change: same DOM and class names, same copy, same tap/pan/pinch rules, same flip, same phone panel.

## Review Focus

1. **No key:** the sign-in route answers 403, not 500, so the client stops retrying and shows "Couldn't connect" straight away. Task 1, curl check.
2. **Phones, reply after panning the pin behind the panel:** the image doesn't slide again. Task 2, test `sameOpening` + manual check 3.
3. **Pins still open their threads** after the switch to `PlacedPin` (desktop popup and phone panel). Task 5, manual checks 1 and 3.
4. **Esc closes both phone panels** (thread / new comment, and the comments list). Tasks 6–7, manual check 4.

---

### Task 1: Sign-in without a key → 403 (review #1)

**Files:**
- Modify: `app/src/app/api/liveblocks-auth/route.ts`

**Why:** `new Liveblocks({ secret })` ran when the file was loaded, and the constructor throws if the key doesn't start with `sk_`. So the route crashed (500) before its own `Missing LIVEBLOCKS_SECRET_KEY` check. The client retries every 5xx, so the user waited 15s for the banner instead of seeing it at once.

- [x] **Step 1:** Move `new Liveblocks({ secret })` inside `POST`, after the check.
- [x] **Step 2:** Check `secret?.startsWith("sk_")` (the same rule the constructor applies), and answer `403 "Missing or invalid LIVEBLOCKS_SECRET_KEY"`. Comment why the check comes first.
- [x] **Step 3: Verify** with `next start`: with the key, `POST /api/liveblocks-auth` → 200; with `LIVEBLOCKS_SECRET_KEY=` → 403 and the message.

### Task 2: No second slide after a reply on phones (review #2)

**Files:**
- Modify: `app/src/lib/selection.ts`, `app/src/lib/selection.test.ts`, `app/src/hooks/useRevealPin.ts`

**Why:** a sent reply calls `select({ kind: "thread", id })` to clear any old error. That's a new object, and `useRevealPin` compared by object (`selection === revealed.current`), so it slid the image again.

**Interfaces:**
```ts
// lib/selection.ts
export function sameOpening(a: Selection, b: Selection): boolean;
```

- [x] **Step 1: Write the failing tests:** same thread with a different `error`/`fromList` → true; new comment at the same spot after a failed send → true; another thread, another spot, another kind, `null` vs. a thread → false; `null` vs. `null` → true.
- [x] **Step 2: Run** `npx vitest run src/lib/selection.test.ts`. Expected: FAIL.
- [x] **Step 3: Implement** `sameOpening`: same kind, and the same thread id or the same spot.
- [x] **Step 4: Run** the tests. Expected: PASS.
- [x] **Step 5:** In `useRevealPin`, replace `selection === revealed.current` with `sameOpening(selection, revealed.current)`, with a comment why.

### Task 3: Validate user ids in `/api/users`, one `userInfo` (review #3 + cleanup)

**Files:**
- Modify: `app/src/lib/users.ts`, `app/src/lib/users.test.ts`, `app/src/app/api/users/route.ts`, `app/src/app/api/liveblocks-auth/route.ts`, `app/src/app/api/users/search/route.ts` (comment only)

**Why:** in the starter's route, `Number(...) ?? 0` never fell back (`Number` returns `NaN`, not null), and `!Array.isArray(getAll(...))` was always false. The avatar URL was also written in two routes.

**Interfaces:**
```ts
// lib/users.ts
export function userIndexFromId(id: string, count: number): number | null; // "user-3" → 3
export function userInfo(index: number, names: readonly string[]): { name: string; avatar: string };
```

- [x] **Step 1: Write the failing tests:** `user-0` / `user-7` → 0 / 7; `user-8`, `user-`, `user-abc`, `user-1.5`, `admin-1`, `""`, `user--1` → null; `userInfo(1, ["Ann", "Bo"])` → Bo and `avatar-1.png`.
- [x] **Step 2: Run** `npx vitest run src/lib/users.test.ts`. Expected: FAIL.
- [x] **Step 3: Implement:** `userIndexFromId` matches `/^user-(\d+)$/` and reuses `isUserIndex`.
- [x] **Step 4: Run** the tests. Expected: PASS.
- [x] **Step 5:** `/api/users` returns `userInfo` for known ids and `undefined` (JSON `null`, an unknown user to Liveblocks) for the rest; no ids → 400. The sign-in route uses `userInfo` too. Fix the "in liveblocks.config.ts" comments (it's `Providers.tsx`).
- [x] **Step 6: Verify** with curl: `?userIds=user-2&userIds=user-abc&userIds=user-99&userIds=bob` → `[Tatum Paolo, null, null, null]`; no ids → 400.

### Task 4: `usePinnedThreads` (review #5)

**Files:**
- Create: `app/src/hooks/usePinnedThreads.ts`
- Modify: `app/src/components/CommentsCanvas.tsx`, `app/src/components/CommentsSidebar.tsx`, `app/src/components/CommentsButton.tsx`

**Why:** `filter((t) => isValidSpot(t.metadata))` was written three times (pins, list, count). One hook keeps them from disagreeing. Memoised, so the canvas and button no longer re-filter on every render.

- [x] **Step 1:** `usePinnedThreads()` = `useMemo(() => threads.filter(isValidSpot on metadata), [threads])`.
- [x] **Step 2:** Use it in the three components; `CommentsButton` counts `.filter((t) => !t.resolved)`.

### Task 5: `PlacedPin` (review #6)

**Files:**
- Create: `app/src/components/PlacedPin.tsx`
- Modify: `app/src/components/Pin.tsx`, `app/src/components/NewCommentPin.tsx`, `app/src/components/PhonePin.tsx`

**Why:** `<CommentPin corner="top-left" className="comment-pin" style={{ transform: translate(…) }}>` was repeated in three pins.

**Interfaces:**
```ts
export function PlacedPin(
  props: { position: Point } & Omit<ComponentProps<typeof CommentPin>, "corner" | "style">
): JSX.Element;
```

- [x] **Step 1:** Check what `FloatingThread` passes its pin (see "Changed while building").
- [x] **Step 2:** `PlacedPin` passes every other prop through to `CommentPin`, and sets `corner`, `className` and the transform.
- [x] **Step 3:** Use it in the three pins; `data-resolved`, `data-state` and `onClick` stay where they were.

### Task 6: `useEscape` (review #7)

**Files:**
- Create: `app/src/hooks/useEscape.ts`
- Modify: `app/src/components/CommentsSidebar.tsx` (and `CommentPanel.tsx` in Task 7)

**Interfaces:**
```ts
export function useEscape(onEscape: () => void, enabled?: boolean): void; // enabled defaults to true
```

- [x] **Step 1:** Move the `keydown` listener into the hook.
- [x] **Step 2:** `SidebarFrame` calls `useEscape(onClose, phone)` (Esc only for the phone panel, as before).

### Task 7: `CommentPanel` is only the frame (review #8)

**Files:**
- Modify: `app/src/components/CommentPanel.tsx`, `app/src/components/CommentsCanvas.tsx`

**Why:** `CommentPanel` called `useThreads()` again to find a thread `CommentsCanvas` already had, and took two optional submit handlers, one of them used depending on `selection.kind`.

**Interfaces:**
```ts
export function CommentPanel(props: { onClose: () => void; children: ReactNode }): JSX.Element; // portal, ✕, Esc
export function PhoneThread(props: { thread: ThreadData; error?: string; onReplySubmit: SubmitHandler }): JSX.Element;
export function PhoneComposer(props: { spot: Spot; draft?: CommentBody; error?: string; failedAt?: number; onSubmit: SubmitHandler }): JSX.Element;
```

- [x] **Step 1:** `CommentPanel` keeps the portal, `.lb-root.comment-panel`, the ✕ and `useEscape(onClose)`.
- [x] **Step 2:** `PhoneThread` and `PhoneComposer` hold the `Thread` / `Composer` exactly as before (error placeholder, `key={failedAt ?? "new"}`, `data-error`, `metadata`, `autoFocus`).
- [x] **Step 3:** `CommentsCanvas` (phone branch) finds the open thread in its own `threads` and renders `<CommentPanel><PhoneThread/></CommentPanel>` or `<CommentPanel><PhoneComposer/></CommentPanel>`. A thread that was just deleted draws no panel, as before.

### Task 8: Small cleanups

**Files:**
- Create: `app/src/lib/threadLink.ts`, `app/src/lib/threadLink.test.ts`
- Modify: `app/src/lib/threadList.ts`, `app/src/lib/threadList.test.ts`, `app/src/components/ThreadRow.tsx`, `app/src/hooks/useThreadLink.ts`, `app/src/app/page.tsx`, `app/src/app/Providers.tsx`, `app/src/components/Pin.tsx`

- [x] **`threadLink` / `filterForLink` → `lib/threadLink.ts`**, with their tests; they are about links, not the list.
- [x] **`page.tsx`:** no `useMemo` around joining two strings (`useExampleRoomId`).
- [x] **`Providers.tsx`:** drop the inner `<Suspense>`; the one in `layout.tsx` already wraps the page (needed by `useSearchParams`).
- [x] **`Pin.tsx`:** `hasMouse()` once per render (it was called twice per pin).

### Verify

- [x] `npx vitest run`: 17 files, 115 tests pass (6 new).
- [x] `npx tsc --noEmit`: nothing printed.
- [x] `npx next build`: passes.
- [x] curl (`next start`): Tasks 1 and 3 checks above; `/` → 200.
- [x] **Manual checks** (by the user, all pass):
  1. Desktop: click a pin → thread opens; reply → the cursor stays in the reply box; Esc closes it.
  2. Desktop: click the image → new comment box; send → the new pin shows.
  3. Phone: tap a pin → panel opens and the pin slides above it; pan the pin behind the panel and reply → no slide.
  4. Phone: new comment in the panel; open the list from `Comments (N)`, close it with ✕ and with Esc; tap a row → thread opens and the pin glides above the panel.
  5. Resolve a thread → faded pin with ✓, `Comments (N)` goes down by one, full strength while open (desktop and phone).
  6. Copy a link from a row and open it in a new tab → sidebar opens, flies to the comment, opens it; a resolved one switches the filter to All.
