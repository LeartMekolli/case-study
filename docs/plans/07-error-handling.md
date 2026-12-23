# Task 7 — Error handling: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every comment failure is visible. Connection problems show in a banner at the top while the image keeps working. A failed send never loses the text of a new comment.

**Architecture:**
- Pure rules in `lib/connection.ts` (`connectionMessage`, `canSend`) and `lib/anchor.ts` (`isValidSpot`).
- A `ConnectionBanner` sits inside the room but outside the loading boundary, and listens to Liveblocks' public hooks.
- A failed send is stored on the selection (`draft`, `error`), and the comment boxes refill from it.
- No Liveblocks code is changed.

**Tech Stack:** React 19, TypeScript strict, Liveblocks 3.23 (`useStatus`, `useLostConnectionListener`, `useErrorListener`, `useSelf`, `onComposerSubmit` + `event.preventDefault()`, `defaultValue`, `overrides`), Vitest.

**Spec:** `docs/plans/00-design.md` (section "Task 7 — Error handling").

## Global Constraints

- Run commands from `app/`. TypeScript strict, no `any`. Logic in pure functions.
- **Never commit.** The user commits; give them the commands.
- Test failures in the throwaway room `http://localhost:3000/?exampleId=claude-test`, never the real room.
- Exact wording (exported constants in `lib/connection.ts`):
  - `CONNECTING = "Connecting to comments…"`
  - `LOST = "Connection lost. Trying to reconnect…"`
  - `FAILED = "Couldn't connect to comments."` (with a **Retry** button)
  - `OFFLINE_SEND = "You're offline — your comment wasn't sent. Try again when you're back online."`
  - `OFFLINE_REPLY = "You're offline — your reply wasn't sent."`
  - `SERVER_SEND = "Couldn't send your comment. Please try again."`
- Banner priority: failed > lost > connecting > none.
- Timing:
  - "connecting" appears when comments aren't ready after **3s** (`SLOW_MS = 3000`)
  - the banner counts as "failed" when they're still not ready after **15s** (`STUCK_MS = 15000`)
- **Ruling (deviates from the spec's `room.reconnect()`):** Retry calls `window.location.reload()`. A stuck comments load (case B) isn't a socket problem, so `reconnect()` wouldn't fix it, while a reload fixes every case. The image is cached, so a reload is quick.

## Review Focus

1. **Offline, type a new comment, press Send:** the box stays open (or reopens) at the same spot with the text and `OFFLINE_SEND`. Going back online and pressing Send posts it. Manual check 3.
2. **Server rejects a send** (route POST `/threads` → 500): the box reopens at the same spot with the text and `SERVER_SEND`. Manual check 4.
3. **Auth endpoint 403 / comments load failing:** "Connecting…" appears after 3s, then "Couldn't connect" with Retry by 15s, and the image still pans and zooms throughout. Manual checks 1–2.
4. **Brand-new room, tap immediately after load:** the box is never disabled, so typed letters stay. Manual check 6.
5. **Phone panel:** all of the above behave the same in the bottom panel, including the refilled text. Manual check 7.

---

### Task 1: Pure rules (tests first)

**Files:**
- Create: `app/src/lib/connection.ts`, `app/src/lib/connection.test.ts`
- Modify: `app/src/lib/anchor.ts`, `app/src/lib/anchor.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // lib/connection.ts
  export type ConnectionState = { lost: boolean; failed: boolean; slow: boolean; stuck: boolean };
  export type BannerMessage = { text: string; canRetry: boolean };
  export function connectionMessage(state: ConnectionState): BannerMessage | null;
  export function canSend(status: Status): boolean; // Status from @liveblocks/client
  // plus the message constants and SLOW_MS / STUCK_MS from Global Constraints

  // lib/anchor.ts
  export function isValidSpot(value: unknown): value is Spot;
  ```

- [ ] **Step 1: Write the failing tests.**
  - `connection.test.ts`:
    - `"shows nothing when all is fine"`: all `false` → `null`.
    - `"says connecting when slow"`: `slow` → `{ text: CONNECTING, canRetry: false }`.
    - `"says lost when the connection dropped"`: `lost` → `{ text: LOST, canRetry: false }`.
    - `"offers retry when failed or stuck"`: `failed` → `{ text: FAILED, canRetry: true }`, and the same for `stuck`.
    - `"shows the most serious problem"`: `{ lost, slow, failed }` all true → `FAILED`; `{ lost, slow }` → `LOST`.
    - `"only sends when connected"`: `canSend("connected")` → `true`; `"connecting"`, `"reconnecting"`, `"disconnected"` and `"initial"` → `false`.
  - `anchor.test.ts`, `"accepts only spots inside the image"`:
    - `{ x: 0.5, y: 0.2 }`, `{ x: 0, y: 1 }` → `true`
    - `{ x: 1.2, y: 0.5 }`, `{ x: NaN, y: 0 }`, `{ x: "0.5", y: 0.5 }`, `{ y: 0.5 }`, `null`, `{}` → `false`
- [ ] **Step 2: Run** `npx vitest run src/lib`. Expected: the new tests fail (the modules or exports are missing).
- [ ] **Step 3: Implement** the functions, with one comment per rule.
- [ ] **Step 4: Run** `npx vitest run`. Expected: all pass (52 + 7 = 59).

### Task 2: Connection banner, readiness and broken pins

**Files:**
- Modify: `app/src/components/CanvasContext.tsx`: add `commentsReady: boolean` to `CanvasState`.
- Modify: `app/src/components/CanvasViewport.tsx`: put `commentsReady` in the context value and its dependencies.
- Create: `app/src/components/ConnectionBanner.tsx`:
  - State: `lost`, `failed`, `slow`, `stuck`.
  - `useLostConnectionListener`: "lost" → `lost = true`; "restored" → `lost = false`; "failed" → `failed = true`.
  - `useErrorListener`: `err.context.type === "ROOM_CONNECTION_ERROR"` → `failed = true`.
  - Two timers (`SLOW_MS`, `STUCK_MS`) start on mount and are cleared once `commentsReady` (from `useCanvas()`) is true; `slow` and `stuck` reset to `false` then.
  - Renders `connectionMessage(state)` as `<div role="status" className="lb-root connection-banner">`, with a Retry `<button>` (calls `window.location.reload()`) when `canRetry` is true. Renders nothing for `null`.
- Modify: `app/src/app/page.tsx`: render `<ConnectionBanner />` inside `RoomProvider`, **before** the `ErrorBoundary`, so it isn't inside the suspense or loading boundary.
- Modify: `app/src/app/Providers.tsx`: add `preventUnsavedChanges` to `LiveblocksProvider`.
- Modify: `app/src/components/CommentsCanvas.tsx`:
  - **F:** `const canComment = useSelf((me) => me.canComment)`. The readiness effect calls `setCommentsReady(canComment)` and cleans up with `false`. First confirm in a brand-new room (`?exampleId=claude-fresh-<n>`) that once `canComment` is true the composer opens enabled. If it doesn't, find the signal Liveblocks' composer uses (`useHasPermissionAccess`, which checks the room permissions first and falls back to the self permission matrix), gate on that instead, and record a ruling.
  - **Broken pins:** draw only `threads.filter((t) => isValidSpot(t.metadata))` (both the phone and desktop branches, and in `selectedSpot`).
- Modify: `app/src/styles/globals.css`: `.connection-banner`
  - fixed, top 12px, centred horizontally, `z-index` above the canvas (below the panel's 10000)
  - Liveblocks theme colours (`var(--lb-background)` / `var(--lb-foreground)`), a rounded pill, a shadow
  - `pointer-events: auto` only on the banner itself
  - a small Retry button

**Interfaces:**
- Consumes: `connectionMessage`, `SLOW_MS`, `STUCK_MS`, `isValidSpot` (Task 1).
- Produces: `CanvasState.commentsReady`.

- [ ] **Step 1: Make the changes.**
- [ ] **Step 2: Run** `npx tsc --noEmit && npx vitest run`. Expected: clean, 59 tests pass.

### Task 3: Failed sends keep the text

**Files:**
- Modify: `app/src/lib/selection.ts`: extend `Selection`:
  ```ts
  | { kind: "new"; spot: Spot; draft?: CommentBody; error?: string }
  | { kind: "thread"; id: string; error?: string }
  ```
  `nextSelection` is unchanged, and its existing tests must still pass.
- Modify: `app/src/components/CommentsCanvas.tsx`:
  - `const status = useStatus()`.
  - `onNewSubmit(comment, event)`: if `!canSend(status)`, call `event.preventDefault()` and `select({ kind: "new", spot, draft: comment.body, error: OFFLINE_SEND })`. Otherwise `close()`.
  - `onReplySubmit(threadId)(comment, event)`: if `!canSend(status)`, call `event.preventDefault()` and `select({ kind: "thread", id: threadId, error: OFFLINE_REPLY })`. Otherwise clear `error` (`select({ kind: "thread", id })`).
  - `useErrorListener`: `err.context.type === "CREATE_THREAD_ERROR"` and `isValidSpot(err.context.metadata)` → `select({ kind: "new", spot: { x, y }, draft: err.context.body, error: SERVER_SEND })`.
  - Pass the handlers, `draft` and `error` down.
- Modify: `app/src/components/NewCommentPin.tsx` and `app/src/components/CommentPanel.tsx` (new-comment branch):
  - `defaultValue={draft}`
  - `onComposerSubmit={onSubmit}` (the new signature `(comment, event)`)
  - a `key` that changes with the draft, so the box remounts and refills (for example `key={error ?? "fresh"}` combined with the spot)
  - when `error` is set, a `<p className="comment-error" role="alert">{error}</p>` under the box: inside the popup's content for desktop (`FloatingComposer` children are the trigger, so render it as a sibling inside the composer form via a wrapper, or below it in the panel). *Builder's call:* the simplest placement that appears under the box in both layouts, recorded as a ruling.
- Modify: `app/src/components/Pin.tsx` and `CommentPanel.tsx` (thread branch): pass `onComposerSubmit={onReplySubmit}`. When the selection has `error`, also pass `overrides={{ THREAD_COMPOSER_PLACEHOLDER: error }}`, so the emptied reply box shows the message.
- Modify: `app/src/styles/globals.css`: `.comment-error` (small red text, padding matching the composer).

**Interfaces:**
- Consumes: `canSend`, `OFFLINE_SEND`, `OFFLINE_REPLY`, `SERVER_SEND`, `isValidSpot` (Task 1); `Selection` (extended here).

- [ ] **Step 1: Make the changes.**
- [ ] **Step 2: Run** `npx tsc --noEmit && npx vitest run`. Expected: clean, 59 pass.
- [ ] **Step 3: Browser checks** (throwaway room, Playwright at 1280×800, plus a phone run at 390×844):
  1. Auth route → 403: "Connecting…" by about 3s, "Couldn't connect" with Retry by about 15s; the image pans and zooms; Retry reloads.
  2. Threads GET → 500: the same as 1.
  3. Go offline, then type and send a new comment: the box keeps the text and shows `OFFLINE_SEND`. Go online and send: the pin appears.
  4. POST `/threads` → 500: the box reopens at the same spot with the text and `SERVER_SEND`.
  5. Offline for more than 5s: the "Connection lost" banner shows; back online, it disappears.
  6. Brand-new room, tap as soon as the comments are ready, type immediately: all the text arrives.
  7. Phone (390×844): checks 3 and 4 work in the panel.
  8. Offline reply: the send is stopped and the reply box shows `OFFLINE_REPLY`.
  9. No regressions: tasks 5–6 desktop and phone behaviour is unchanged.
- [ ] **Step 4: Docs.**
  - Add a `CLAUDE.md` Architecture line about error handling (banner for connection, box keeps the text, offline sends stopped before sending, Retry reloads).
  - Add browser findings to the design doc's Task 7 section.
- [ ] **Step 5: Hand over commit commands** (docs; lib + tests; banner + readiness + pins; failed sends).

---

## Follow-up: create the room at sign-in (case F)

**Goal:** the first visit to a brand-new room works (the comment box can be typed in), without a reload. This matters most for anyone running the app with a new Liveblocks key: every room is new for them.

**Cause:** when the page opens, Liveblocks loads the room's comments and opens the live connection at about the same time. The live connection creates the room. If the comments request reaches Liveblocks first, it gets `404` (no such room), Liveblocks stores "no permissions" for the room (`permissionHints: {}`), and the comment box disables itself until Liveblocks next refreshes (a reload, a tab switch, or its 5-minute poll).

**Fix:** every request to Liveblocks needs a sign-in from our route first. So the route makes sure the room exists (`liveblocks.getOrCreateRoom`) before it signs the user in. Then the room always exists before the comments request.

**Changes**
- `lib/rooms.ts` (new): `ROOM_PREFIX = "liveblocks:examples:"` and a pure `roomToCreate(body: unknown): string | null`: the room named in the sign-in request (`{ room }`, sent by Liveblocks), only if it is a string starting with the prefix and has a name after it; otherwise `null`. Only rooms this app is allowed to use get created.
- `lib/rooms.test.ts` (new): a valid room → its id; another prefix → null; prefix only → null; not a string / missing / not an object → null.
- `app/api/liveblocks-auth/route.ts`: read the body (an unreadable body counts as none), and if `roomToCreate` returns a room, `await liveblocks.getOrCreateRoom(room, { defaultAccesses: [] })`. Access stays decided by the sign-in (`session.allow`, which now uses `ROOM_PREFIX`). If creating fails, log it and carry on: signing in still works and reports key problems as before.
- Docs: case F in `00-design.md` Task 7, a `CLAUDE.md` Architecture line.

**Limitation:** Liveblocks reuses a sign-in for other rooms it allows, so switching to another new room without a reload (changing `?exampleId=` in place) skips the route. Not a path users take.

**Checks**
- [x] New tests fail first, then pass; `npx tsc --noEmit` clean.
- [x] Before the fix, on a dev server: sign in for a brand-new room, then ask for its comments straight away (no live connection) → `404`. After the fix, the same with another new room → `200`.
- [x] Browser (user): open `/?exampleId=<new name>` once, tap the image and type straight away: the text appears, no reload needed.
- [x] Hand over commit commands.
