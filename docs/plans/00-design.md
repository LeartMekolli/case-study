# Image Commenting App — Design

Status: all tasks agreed and built. Each task's section records what was decided, and "Found while building" records what changed on the way.

## Intent

A case-study submission (Part B): a React app where users click on an image to leave comments pinned to that exact spot, like commenting in Figma, with Liveblocks as the real-time collaboration layer. Several people can open the app at once and see each other's comments live.

The reviewers judge decisions and explanations most, especially the hard parts: **comments staying anchored through zoom and pan**, and **the thread flip near edges**. Every line must be explainable in a live walkthrough. So the hard parts are written by us, in small pure functions with unit tests, not hidden inside libraries.

## Goals

- Click anywhere on the image → a comment box opens at that exact spot → the comment is saved there and syncs to everyone in real time.
- Drag the image to pan; zoom in and out with controls.
- Pins stay on their exact spot on the image at every zoom level and while panning, for every user, on every screen size.
- Comment threads open inwards when the pin is close to an edge of the image, so they stay over the image.
- Works on phones and desktops (responsive).
- Visible, helpful behaviour when things go wrong: lost connection, empty comment, image that won't load.
- Optional: editing your own comments (Task 8).

## Non-goals

- Multiple images, image upload, or switching images.
- Real login or user accounts.
- ~~Pinch-to-zoom on touch screens (phones zoom with the buttons).~~ Added in Task 10.
- Movable (draggable) pins.
- Deployment (may be added at the end if time allows).

## Anti-goals (would be a failure even if it "works")

- Pins that drift off their spot after zooming, panning, or on another user's screen size.
- Hard parts implemented by a library we can't explain line by line.
- Silent failures — a comment that vanishes, a blank screen when the image fails.

## Constraints

- Built on the Liveblocks `nextjs-comments-canvas` starter (Next.js + React + TypeScript), as the brief requires. The app lives in `app/`.
- Liveblocks secret key stays server-side in `app/.env.local`; never committed.
- Deadline: Thursday 2026-12-24.
- Small, clear commits; an "AI usage" section in the root README.

## Starting point (what the starter does today)

- Auth route issues tokens using the secret key; each page load signs in as a **random fake user** (`src/database.ts`); room access allowed for `liveblocks:examples:*`.
- Room id: `liveblocks:examples:nextjs-comments-canvas`.
- Threads store metadata `{ x, y, zIndex }` as **screen pixels** (`e.clientX/Y`) — breaks under pan/zoom.
- Threads render via Liveblocks `FloatingThread` with a fixed `side="right"`; pins are draggable via `@dnd-kit`.
- New comments are placed via a `+` button → placing mode → click.
- Only one error case handled: an `ErrorBoundary` around thread loading.

## Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| **A. Build pan/zoom and the phone panel ourselves** — a `useViewport` hook holds `zoom, panX, panY`, applied as a CSS transform; pins in an overlay layer positioned by our own maths | More code (~150–250 lines), no free pinch-zoom; but every graded hard part is our own small, testable, explainable code | **Chosen** |
| B. Libraries (`react-zoom-pan-pinch`, `vaul`) | Faster, pinch/touch included; but anchoring and click-vs-drag depend on library internals — weak answer in a live walkthrough | Rejected |
| Mixed (own pan/zoom, `vaul` drawer) | Saves ~40 lines only | Rejected |
| Draw on `<canvas>` / Konva | Liveblocks comment UI is HTML; two rendering systems for no benefit | Dropped |

Why A: the brief grades the hard parts and requires explaining them live; time is not the constraint.

## Decisions

1. **Pan/zoom built in-house** (Approach A). View state is per user and never stored in Liveblocks; Liveblocks holds only shared data (threads).
2. **Pin positions are stored relative to the image**, not the screen. Screen position is computed on every render from the stored image position plus the current pan and zoom. Format: 0–1 fractions of the image (decided in task 4).
3. **Clicking the image adds a comment.** No `+` button or comment mode. A drag pans; a click (pointer moved less than a few pixels) opens the comment box. If a thread or comment box is already open, a click only closes it. The starter's `+` button and placing mode are removed.
4. **Pin dragging is removed** (not in the brief; conflicts with panning). `@dnd-kit` goes away.
5. **Threads open inwards from any nearby edge of the image**: near the right edge → open to the left; near the bottom → grow upwards; and so on. Implemented by our own pure function choosing `FloatingThread`'s `side` and `align`. (Exact rule and thresholds: decided in Task 5.)
6. **Phones show threads in a bottom panel** that slides up, keeping the pin visible above it (as Figma's mobile app does). Larger screens use the popup beside the pin. Breakpoint 640px (confirmed in Task 6).
7. **New Liveblocks room name** (keeping the `liveblocks:examples:` prefix so the auth route still allows it), so old screen-pixel comments don't load.
8. **Tests:** unit tests for the pure logic (coordinate conversion, zoom/pan maths, edge rule, comment validation). Tool: Vitest (added in Task 1).

## Task 1 — Image on the canvas (agreed)

- One fixed image, `app/src/assets/canvas-image.png` (chosen by the user).
- Shown fitted to the screen and centred with a margin, on desktop and phone.
- **Window resize keeps the user's view** (decided): the "fit" size is a base scale computed from the window size; the user's zoom multiplies it and their pan is kept. Resizing only recomputes the fit — it never resets zoom or pan. **100% zoom = image fitted to the screen**, and the Fit button returns there. Task 1 builds the fit; tasks 2–3 add pan and zoom on top of it.
- If it fails to load: a clear message ("Couldn't load the image") with a **Retry** button.
- Built as the container that pan/zoom (tasks 2–3) will move and that pins (task 4) will sit on top of.
- No pan, zoom, or comment changes yet.
- *Builder's call:* a plain `<img>` (not Next's `<Image>`).
- **Image size known at build time** (decided): the image lives in `app/src/assets/` and is imported, so Next.js provides its width/height without downloading it. Layout (and later the pins) doesn't wait for the image; the `<img>` element itself reports loaded/error.
- *Builder's call:* the image and canvas render **independently of Liveblocks** — outside the room's loading/error wrapper. Only the pins and threads wait for Liveblocks. A slow or failed connection must never hide the image, and the image's own error/Retry state must never be hidden behind a Liveblocks spinner.

## Task 2 — Pan (agreed)

**What the user sees**
- Cursor: `grabbing` while dragging. *(Task 4 added a comment cursor over the image; Task 10 made the background the normal arrow, since a drag there no longer pans.)*
- **Limit:** at least **80px** of the image always stays on screen on each axis; dragging further stops movement in that direction. On window resize the limit is re-applied so the image can't end up out of reach.
- A press-and-release without movement is not a pan (task 4 turns it into a comment).
- On touch screens, the canvas has `touch-action: none` so a finger drag pans the image instead of scrolling/zooming the page.
- Out of scope: zoom (task 3), keyboard panning, momentum. The starter's pins don't follow the pan until task 4 replaces them.

**Approaches**

| Approach | Trade-off | Decision |
|---|---|---|
| **A. Pointer events + every move updates React state** (`useViewport` with `useReducer`) | One source of truth for image (and later pins); reducer is a pure, testable function; re-render per move is cheap at this size | **Chosen** |
| B. Pointer events, move the image's CSS directly during drag, save to state on release | Slightly smoother on huge scenes; but position lives in two places, pins would need the same trick, harder to explain/test | Rejected |
| Reuse `@dnd-kit` | Built for dragging items onto targets, not moving a view; being removed in task 4 | Dropped |

**How**
- **Lift state up:** a new parent canvas component owns the container size (`useElementSize`), the view (`useViewport`) and the image rect (`getImageRect`). It renders the image layer (`ImageCanvas`, now given the rect) and the comments layer as children. The page renders this parent instead of `ImageCanvas` directly; the Liveblocks part stays inside it, still separate from the image.
- **Drag handling** on that parent's root element, so drags over the comments layer are caught too: `pointerdown` (primary button / first finger only; others ignored) → `setPointerCapture` → `pointermove` dispatches a pan by the movement delta → `pointerup`/`pointercancel` ends the drag.
- **`useViewport`**: `useReducer` over `View` (`{ zoom, panX, panY }`). Task 2 actions: pan by a delta, and re-clamp (on resize). Task 3 adds zoom actions.
- **`clampPan`** (pure, in `lib/viewport.ts`): limits pan so ≥ 80px of the image stays visible on each axis, given container size and drawn image size. The stored pan is always clamped (so dragging back from the limit responds immediately).
- **Tests:** `clampPan` and the reducer.

## Task 3 — Zoom (agreed)

**What the user sees**
- Controls bottom-right: `−` · current % · `+` · `Fit`. 100% = image fitted to the screen. Buttons ≥ 40px (tappable).
- `−`/`+` zoom by **×1.25**, keeping the **screen centre** still. Limits **25%–400%**; the button at a limit is disabled.
- `Fit` → 100%, pan reset (image re-centred).
- **Mouse wheel / trackpad pinch** zoom smoothly (proportional to the scroll), keeping the **point under the cursor** still. Pinching on the canvas never zooms the browser page.
- After every zoom the 80px pan limit is re-applied.
- Out of scope: keyboard shortcuts, pinch on phone touchscreens (phones use the buttons). *(Pinch on touch screens was added in Task 10.)*

**Approach** — one sensible way, building on task 2: new actions on the existing `viewReducer`, so zoom is pure and testable like pan. A library or CSS `zoom` would bypass the view state that pins (task 4) read from.

**How**
- `zoomAt(factor, point)` reducer action: new zoom = old × factor, clamped to 25%–400%; with `k = newZoom / oldZoom`, the pan becomes `pan × k + (point − centre) × (1 − k)` per axis — this keeps the image point under `point` still. Buttons pass the container centre (so pan just scales by `k`). Then `clampPan`.
- `fit` action → the default view.
- Wheel: a native `wheel` listener with `passive: false` (React's `onWheel` can't prevent the page zoom), `preventDefault()`, factor from a pure helper based on `deltaY` (trackpad pinch arrives as `ctrlKey` + wheel and gets a higher sensitivity).
- `ZoomControls` component; rendered by `CanvasViewport` on top of the comments layer.
- **Tests:** the zoom actions and the wheel-factor helper.

## Task 4 — Click-to-comment with image anchoring (agreed)

**What the user sees**
- Click on the image → the Liveblocks comment box (`FloatingComposer`, as in reference 1) opens at that spot, with an empty `CommentPin` marking it.
- Click on the grey area outside the image → nothing happens.
- If a thread or the comment box is open, a click anywhere only closes it. Unsent text is discarded.
- Send → the comment is saved on that spot and appears live for everyone. The box closes and the new pin shows **closed** (reference 2); clicking it opens the thread (reference 3). *(Replaces the starter's unreliable "created in the last 100 ms → open" trick.)*
- Click a pin → its thread opens. **One thing open at a time** (a thread or the comment box).
- Pins (and an open box/thread, which follows its pin) stay on their exact spot through pan, zoom and window resize, on every screen size. Pins keep a constant on-screen size at every zoom (like Figma).
- **Only a tap closes** an open thread or comment box. Panning, wheel/pinch zoom and the zoom buttons keep it open (it rides along with its pin, as in Figma). Esc still closes it.
- Pins can't be dragged; a drag starting on a pin pans.
- *Builder's call:* taps only add comments once the image has loaded; pins still show if it failed.
- The starter's `+` button and placing mode are gone.

**Approaches**

| Choice | Option | Trade-off | Decision |
|---|---|---|---|
| Click vs drag | **A. `usePanDrag` reports taps**: < 5px total movement between press and release → `onTap(point)`; more → pan | One place, one rule; no "ignore the click after a drag" flag; changes tested code we own | **Chosen** |
| | B. Browser `click` + a "just dragged" flag | Pan untouched, but two systems synced by a flag; fragile on touch | Rejected |
| Pin placement | **A. Own pure functions** `imageToScreen` / `screenToImage`; pins placed with `transform: translate(x, y)` | Anchoring is our tested code; same formula both ways (round-trip test); task 5–6 need pin screen positions anyway | **Chosen** |
| | B. CSS: a box over the image, pins at `left: 62%` | Slightly less code; but anchoring happens in the browser, no unit test; click direction still needs JS | Rejected |

**How**
- **Stored data:** thread metadata is `{ x, y }` as **fractions of the image (0–1)**, e.g. `{ x: 0.62, y: 0.3 }`. Independent of screen, zoom and pan. `zIndex` is dropped (it only served pin dragging). Update `ThreadMetadata` in `liveblocks.config.ts`.
- **New room:** `liveblocks:examples:image-comments` (prefix kept so the auth route allows it).
- **Pure functions** (`lib/anchor.ts`):
  - `imageToScreen(spot, rect)` → `{ x: rect.x + spot.x × rect.width, y: rect.y + spot.y × rect.height }`.
  - `screenToImage(point, rect)` → the fraction, or `null` if the point is outside the image (or the rect is empty).
- **Open state:** one value, `Selection = null | { kind: "new"; spot } | { kind: "thread"; id }`, held in one place.
- **Tap rule** (pure, `lib/selection.ts`): `nextSelection(wasOpen, point, rect)` → something was open at the press → `null` (close only); else on the image → `{ kind: "new", spot }`; else → `null`.
- **Tap detection:** `usePanDrag` gets a 5px threshold (total distance from the press) and an `onTap(point)` callback for releases under it; pan only starts once the threshold is passed. The point is in canvas coordinates (relative to the canvas's top-left).
- **Wiring:** `CanvasViewport` already owns the rect. It shares the rect, the selection and a setter with the comments layer (a small React context, or props — builder's call), and turns `onTap` into `nextSelection`. The selection state itself doesn't depend on Liveblocks, so it can live outside the room.
- **Components:** `CommentsCanvas` renders a `Pin` per thread (`CommentPin` inside `FloatingThread`, `open`/`onOpenChange` controlled by the selection) and, when the selection is `new`, a `NewCommentPin` (`FloatingComposer` with `metadata: spot`; on submit → selection `null`).
- **Click-through:** the comments layer is `pointer-events: none`; pins are `pointer-events: auto`. Then the `z-index: 1` workaround on `.image-canvas-message` is removed.
- **Removed:** `PlaceThreadButton`, `DraggableThread`, `src/hooks.ts` (`useMaxZIndex`), `@dnd-kit/core` (uninstalled).
- **Tests:** `imageToScreen`, `screenToImage` (inside/outside/edges, round trip, at different zooms and pans), `nextSelection`, and the tap threshold if it is extracted as a pure helper.

**Keeping popups open (pitfall for the builder):** Radix (inside Liveblocks' popovers) closes an open popover on any `pointerdown` outside it and reports it through `onOpenChange(false)`. Because `open` is controlled by our selection, we **ignore `onOpenChange(false)` while a press on the canvas or zoom controls is in progress** (a ref set on press, cleared on release); our own tap rule does the closing instead. `onOpenChange(false)` from Esc is honoured. If this is ignored, the closing tap would also open a new comment box, and panning would discard unsent text.

**Found while building (browser checks):** the Liveblocks free-plan badge covered the zoom buttons → moved to bottom-left (`badgeLocation`). A drag starting on a pin was cancelled by the browser's native image drag (the avatar `<img>`) → `usePanDrag` prevents `dragstart`. In a brand-new room the comment box is disabled for ~1s while Liveblocks checks permissions → task 7.

## Task 5 — Threads open inwards (agreed)

**What the user sees**
- A thread or new-comment box opens to the right of its pin and grows downwards, as now, **unless it wouldn't fit** inside the image. Then it opens to the left, and/or grows upwards (its bottom lines up with the pin).
- If neither side fits (a small image, e.g. zoomed far out), it opens towards the side with more room. Phones get the bottom panel in task 6.
- A long thread stops growing at a **maximum height (~400px, lower on short screens)**. Only its list of comments scrolls; the reply box stays visible at the bottom.
- While a thread is open, panning and zooming keep it open (task 4); its direction is re-checked on every move, so it switches sides when its pin nears an edge. A pin panned off screen takes its thread with it.

**Found during the brainstorm:** Liveblocks' popups (Radix) already dodge the *window* edge on their own, and Liveblocks doesn't let us turn that off. In the browser it flips left near the right edge, but near the bottom it only slides the box up over the pin (no flip), and it reacts only at the last moment. Our rule decides the direction up front from the image's edges; Radix's dodging stays on for the window's edges, which matter when zoomed in (the image runs past the window).

**Approaches**

| Choice | Option | Trade-off | Decision |
|---|---|---|---|
| Edge rule | **1. "Does it fit?"** — flip only when the popup wouldn't fit before the image's edge | Flips only when needed (like Figma); needs a known height → max height | **Chosen** |
| | 2. "Which half is the pin in?" | Simplest; but flips even with plenty of room | Rejected |
| Size the rule checks | **A. Fixed maximum size** (350px wide, max height) | Simple pure function; direction never changes while the thread grows; a short thread near the bottom may grow up when it would have fit down | **Chosen** |
| | B. The popup's measured size | Flips only when truly needed; but the thread could jump while you type a reply; extra measuring code | Rejected |
| Long threads | **Max height + scrolling comments list** | Height known, reply box always reachable | **Chosen** |
| | Liveblocks' "show last N comments" | Comment lengths vary, so the height is still unknown | Rejected |

Edges are the **image's** edges, so threads open over the image. When zoomed in, the image runs past the window; there Liveblocks' own dodging keeps the popup on screen (near the right edge it flips it left, near the bottom it slides it up).

**How**
- **Pure function** (`lib/placement.ts`): `choosePlacement(pin, image)` → `{ side: "left" | "right", align: "start" | "end" }`. `pin` = the pin's spot in canvas pixels (from `imageToScreen`), `image` = where the image is drawn (`rect`). Uses fixed constants: popup width (350px), max height, the gap between pin and popup, and a margin from the edge.
  - Sideways: right if `pin.x + pinSize + gap + width + margin ≤ image.x + image.width`; else left if it fits between the image's left edge and the pin; else the side with more room.
  - Vertically: `align: "start"` (grows down) if `pin.y + maxHeight + margin ≤ image.y + image.height`; else `"end"` (grows up) if it fits upwards inside the image; else the side with more room.
- **Used by** `Pin` (`FloatingThread`) and `NewCommentPin` (`FloatingComposer`) via their `side` / `align` props; recomputed every render.
- **CSS:** cap the floating thread's height; `.lb-thread-comments` scrolls, `.lb-thread-composer` stays. Cap is lower on short screens.
- **Tests (7):** centre → right/down; near the image's right edge → left; near its bottom → up; bottom-right corner → left/up; small image in a big window and image bigger than the window → the image's edges decide; no room either side → bigger side; exactly on the limit → right/down.
- **Out of scope:** the phone bottom panel (task 6).
- *Builder's call:* exact constant values (gap, margin, the cap on short screens), matching Liveblocks' rendered sizes.

**Found while building (browser checks):** with a fixed 400px height, on an image drawn ~800px tall every pin in its lower half grows upwards (the price of option A). In a long thread Liveblocks' comments shrank and overlapped instead of scrolling → each comment is now kept at full height (`flex-shrink: 0`). When the image is drawn shorter than ~420px (a short window, or zoomed out) neither direction fits; the rule picks the bigger side and Radix slides the popup the last bit into view if it reaches the window's edge (phones get task 6's panel).

## Task 6 — Phone bottom panel (agreed)

**Why:** on a phone (390px wide) the task 5 popup (350px) doesn't fit either side of the pin; in the browser it opened partly off the left edge, unreadable. Phones get a bottom panel instead, as in Figma's mobile app.

**What the user sees**
- Screens **narrower than 640px**: tapping a pin or the image opens a **panel fixed to the bottom of the screen**, full width, as tall as its content and **at most half the screen**. It slides up.
  - Thread selected → the thread (comments, replies, reactions); a long thread scrolls inside the panel, reply box stays visible.
  - New comment → the comment box, focused, saved on the tapped spot.
- **The pin stays visible:** when the panel opens and the pin would be hidden behind it, the image slides up (once) so the pin sits just above the panel. If task 2's 80px pan limit stops it, the pin may stay partly covered (rare).
- **Closing:** a **✕ button** in the panel, a tap on the image, or Esc. After closing the image stays where it slid to (no jump back).
- While the panel is open, panning and zooming work as now; the panel stays open, the pin moves freely (no further automatic sliding).
- 640px and wider: unchanged (task 5 popup). Crossing 640px (rotate / resize) switches automatically.
- The phone keyboard must not cover the panel's input (checked in the browser's phone mode; the user checks on a real phone).

**Approaches**

| Approach | Trade-off | Decision |
|---|---|---|
| **A. Own `CommentPanel` showing Liveblocks' plain `Thread` / `Composer`** | Our own simple, explainable code; Liveblocks still does replies/sending; two display paths, but one shared selection | **Chosen** |
| B. Restyle the popups to the bottom with CSS on phones | Least code; but fights the library's inline positioning (`!important`), fragile, hard to explain | Rejected |
| C. Drawer library (`vaul`) | Swipe-to-close for free; extra dependency to explain; rejected in the original design | Rejected |

**How**
- **Pure functions** (`lib/panel.ts`):
  - `usesPanel(width)` → `width < 640` (`PANEL_BREAKPOINT = 640`).
  - `revealOffset(pinY, areaHeight)` → how far to move the image up so the pin's bottom (`pinY + PIN_SIZE`) is a margin above the panel's top (`areaHeight / 2`, the panel's maximum height — fixed, like task 5); `0` if already visible.
- **`CommentsCanvas`:** if `usesPanel(area.width)`, pins are plain `CommentPin` buttons (no popup) that select their thread, and a `CommentPanel` shows the selection. Otherwise it renders as today.
- **`CommentPanel`** (new): fixed to the bottom; shows `Thread` or `Composer` (with `metadata: spot`, `onComposerSubmit` → close) for the selection; ✕ button → `select(null)`; CSS slide-up.
- **Reveal:** when the selection changes to something open on a phone, the comments layer computes the pin's screen position and calls `panBy(0, -revealOffset(...))` once. `panBy` is shared through the canvas context.
- **Taps in the panel** must not pan or count as taps on the image (it sits outside the canvas's tap handling, like the zoom controls).
- **Tests:** `usesPanel` (639 → true, 640 → false); `revealOffset` (pin above the panel → 0; pin under it → the exact amount incl. margin; pin exactly at the limit → 0).
- *Builder's call:* the margin above the panel, animation details, ✕ styling, how the keyboard case is handled (e.g. `dvh` units).

**Found while building (browser checks):** the panel needs `@types/react-dom` for `createPortal` (dev dependency added). The Liveblocks badge (z-index 9999) covered the panel's reply box → the panel sits above it (10000) and the badge shows again when it closes. Finger scrolling and the mouse wheel scroll the thread inside the panel without moving the image, confirming the portal works. The ✕ sits in its own top bar so it never covers the thread's buttons. In `npm run dev`, Next.js's own dev-tools button (bottom-left "N") overlaps the panel; it doesn't exist in the built app.

## Task 7 — Error handling (agreed)

**Why:** the brief judges visible error handling, and "no silent failures" is an anti-goal. Reviewers will likely turn the network off, send a comment, or break the key.

**What Liveblocks already handles (researched in its source and tested in the browser):**
- Empty / whitespace-only comments: the send button is disabled (its emptiness check trims the text).
- Short connection blips: reconnects quietly; only drops longer than **5s** are reported as "lost".
- (Ours, task 1: image load failure → message + Retry.)

**What fails silently today (each reproduced in a throwaway room, `?exampleId=claude-test`):**

| # | Case | Today |
|---|---|---|
| A | Sign-in fails (missing/wrong secret key, auth 403) | Loading logo forever; taps do nothing |
| B | Comments fail to load | Loading logo forever (20s+); our `ErrorBoundary` never shows — Liveblocks retries instead of throwing |
| C | Connection lost | Nothing on screen |
| D | Send while offline | Box closes, comment vanishes, never comes back. **Liveblocks reports no error** (its source only emits errors that have a server response; network errors are rethrown) |
| E | Server rejects a send | Pin flashes and vanishes in <0.5s; Liveblocks emits `CREATE_THREAD_ERROR` (with the text `body` and the `metadata` spot) — nothing shows it |
| F | First second of a brand-new room | The comment box opens **disabled** (Liveblocks' own "can this user comment?" check, `useHasPermissionAccess`); typed letters are lost |

**What the user sees (decided)**
- **Connection problems → one banner at the top of the screen**; the image keeps panning and zooming underneath (it never depends on Liveblocks, task 1). Short, plain wording; no codes:
  - loading takes more than a few seconds → "Connecting to comments…"
  - connection lost (>5s) → "Connection lost. Trying to reconnect…"
  - failed / sign-in error → "Couldn't connect to comments." + **Retry**
  - all fine → no banner.
- **Send problems → at the comment box.** The text is never lost (new comments):
  - offline when pressing send → the send is stopped, the text stays, a short red message under the box ("You're offline — your comment wasn't sent. Try again when you're back online.").
  - server rejects it → the box reopens at the same spot with the text and "Couldn't send your comment. Please try again."
- **The image error** stays in the middle (task 1): without the image there's nothing else to show.
- **Taps open the comment box only once it can be typed in** (fixes F).
- **Pins with broken metadata** (missing / non-numeric / outside 0–1 `x`, `y`) are skipped, not drawn in a wrong place.
- **Closing the tab with a send still pending** → the browser's "Leave site?" warning (Liveblocks' `preventUnsavedChanges`).
- **Known limitation (accepted):** a reply inside an existing thread sent while offline is stopped with a message, but its text can't be put back (Liveblocks' thread reply box has no `defaultValue`). A send that fails mid-flight (connection drops during the request) is still silent apart from the banner.

**Approaches**

| Approach | Trade-off | Decision |
|---|---|---|
| **A. Own small pieces on Liveblocks' public hooks** (`useStatus`, `useLostConnectionListener`, `useErrorListener`, `onComposerSubmit` + `preventDefault`, `defaultValue`), rules in pure functions | Errors shown where they happen; text kept; testable; no new dependency | **Chosen** |
| B. Toast library (e.g. `sonner`) | Less layout work; but toasts vanish, extra dependency, not where the error happened, doesn't keep the text | Rejected |
| C. React error boundaries | Liveblocks retries forever instead of throwing (tested), so a boundary never triggers | Rejected |

No Liveblocks code is changed; everything uses its public API.

**How**
- **Pure functions** (`lib/connection.ts`, `lib/selection.ts`, `lib/anchor.ts` — builder's call on exact files):
  - `connectionMessage({ status, lost, failed, slow })` → `{ text, canRetry } | null`.
  - `canSend(status, browserOnline)` → `true` only when `"connected"` and `navigator.onLine` (see "Found while building").
  - `isValidSpot(metadata)` → `x`, `y` are finite numbers in 0–1.
- **`ConnectionBanner`** (new): rendered inside `RoomProvider` but **outside** `ClientSideSuspense`/`ErrorBoundary`, so it shows while comments are stuck loading. Uses `useStatus`, `useLostConnectionListener` ("lost"/"restored"/"failed"), `useErrorListener` (`ROOM_CONNECTION_ERROR` → failed), and a timer for "slow" (comments not ready after 3s, `SLOW_MS`); still not ready after 15s (`STUCK_MS`) counts as failed, with Retry. Retry reloads the page (see "Found while building"). Fixed at the top, centred, above the canvas; doesn't block pan/zoom.
- **Failed drafts:** the `"new"` selection gains optional `draft?: CommentBody` and `error?: string`.
  - Offline: `onComposerSubmit` checks `canSend(status)`; if not, `event.preventDefault()` and `select({ kind: "new", spot, draft: comment.body, error })`. (Liveblocks empties the box after any submit, so the box is refilled from `draft`.)
  - Server error: `useErrorListener` on `CREATE_THREAD_ERROR` → `select({ kind: "new", spot: error.context.metadata, draft: body, error })` (spot validated with `isValidSpot`).
  - `NewCommentPin` (popup) and `CommentPanel` (phone) pass `defaultValue={draft}` and show `error` under the box; the box remounts when the draft changes (a `key`).
  - Replies (`Thread`'s `onComposerSubmit`): offline → `preventDefault` + show the error message (text not restorable).
- **F:** the sign-in route creates the room before signing in (`getOrCreateRoom`), so Liveblocks' permission check never runs against a room that doesn't exist yet. *(Planned as waiting for `useSelf(me => me.canComment)`, which didn't help; see "Found while building".)*
- **Invalid pins:** `CommentsCanvas` filters threads with `isValidSpot(thread.metadata)`.
- **`preventUnsavedChanges`** on `LiveblocksProvider`.
- **Tests:** `connectionMessage` (each state, priority: failed > lost > slow > none), `canSend`, `isValidSpot` (valid, missing, NaN, out of range).
- *Builder's call:* banner styling (light/dark via Liveblocks variables, like the phone panel), the "slow" delay, exact error wording within the above.

**Found while building (browser checks):**
- **Case F: the sign-in route creates the room.** In a brand-new room the box isn't just disabled for ~1s: on the *first visit* it can stay disabled. The comments request and the live connection start together; the live connection creates the room, and if the comments request gets there first it gets `404 ROOM_NOT_FOUND`, so Liveblocks stores an empty permission answer; a reload fixes it. `useSelf(me => me.canComment)` doesn't help. Fix: the auth route calls `getOrCreateRoom` (only for `liveblocks:examples:` rooms) before signing in, so the room always exists first. Checked with plain requests: a new room's comments request went from `404` to `200`. Cost: about 0.4s more per sign-in.
- **Liveblocks needs 2–4s to notice going offline**; a send in that window was still lost. `canSend` also checks `navigator.onLine`, which the browser updates at once.
- **Retry reloads the page** instead of `room.reconnect()`: a stuck comments load isn't a socket problem.
- **The message under the box** is passed as `data-error` on Liveblocks' `<form>` and shown with CSS `::after` (Liveblocks has no slot there). Liveblocks' popup styles make `::after` absolute, so it's reset to `position: static`.
- **Each failed send gets a new `failedAt`,** so the box remounts and refills even when the same text fails twice.
- **Offline replies** show the message as the emptied reply box's placeholder (`THREAD_COMPOSER_PLACEHOLDER` override).

## Task 8 — Comment editing (agreed)

**Why:** editing existing comments is the brief's second optional feature.

**What the user sees**
- Your own comments have a ⋯ menu with **Edit** and **Delete**, in the popup and in the phone panel. An edited comment says "(edited)".
- Other people's comments have no Edit or Delete; you can still reply and react.
- Edits reach other windows live, like new comments.

**Approaches**

| Choice | Options | Decision |
|---|---|---|
| The editor | **A. Liveblocks' own** (the `Thread` already has it) / B. our own edit box | **A**: it works the same as sending a comment, with nothing new to build or test |
| Who counts as "you" | A user picker / **one user per tab** | **One user per tab** (built in Task 11): a picker adds a screen before the image, for a demo with no real login |

**How**
- No code of our own. Liveblocks shows Edit and Delete only on comments whose author is the signed-in user (`comment.userId === currentUserId` in its `Comment`).
- So editing depends on the user staying the same. The starter's sign-in route picked a random user on every token request, so a reload (or even the same page) could sign you in as someone else, and your comments stopped being yours.

**Found while building:** the stable user was built in Task 11 ("One window was two people"): each tab picks its user once and keeps it in `sessionStorage`. Your comments stay editable after a reload of that tab; a new tab is a new person.

## Task 9 — README (agreed)

**Why:** the brief asks for setup instructions that work in a few minutes, and an "AI usage" section.

**What the reader sees** (root `README.md`, above the brief)
- **Setup:** Node version, the Liveblocks secret key in `app/.env.local` (from `.env.example`, never committed), `npm install` and `npm run dev`. The room is created on first sign-in, so there's nothing to set up in the dashboard.
- **Try it with someone else:** a second window, and `?exampleId=` for a new, empty room.
- **Tests:** `npm test`, and what they cover.
- **AI usage:** the tools, what they were used for, and three short examples of where the AI was wrong. The full list, with the decisions, is in `AI_USAGE.md`.

**How:** plain Markdown, no code. The brief stays in the README below the new sections.

## Task 10 — Review fixes (agreed)

**Why:** a review of the running app (desktop, tablet, phone, two users at once) found gaps a reviewer would hit quickly. Touch screens could only zoom with the buttons. On a phone the image was small (326px wide on a 390px screen). The light image had no visible edge on the light background, though a click only comments on the image. Typing right after opening a thread went nowhere. Resolved threads looked exactly like open ones. A crash in the comments layer showed plain full-screen text with no Retry. The tab said "Liveblocks". A drag on the empty background around the image moved it, which felt wrong.

**What the user sees**
- **Touch screens:** two fingers zoom around the point between them, and moving both fingers pans; the spot between the fingers stays under them. A pinch never opens a comment box or a thread, and if one finger is lifted the image stays still until both are up. No double-tap zoom.
- **Phones (< 640px):** the fitted image has 12px padding instead of 32px (366px wide instead of 326px on a 390px phone).
- **The image has a frame** (thin border, soft shadow), in light and dark mode.
- **Opening a thread puts the cursor in its reply box** (as in Figma), so you can type straight away; not where it would pop up an on-screen keyboard.
- **Resolved threads keep their pin,** faded with a small green ✓; full strength on hover or while the thread is open. Re-opening brings it back for everyone.
- **A crash in the comments layer** shows in the top banner: "Couldn't load comments." + **Retry**. The image keeps working.
- **Tab title:** "Image comments".
- **Panning starts only on the image** (or a pin). A drag on the background does nothing, and the cursor there is the normal arrow. Wheel and pinch zoom from anywhere.
- Dropped: the pin under the zoom bar (only at some window sizes), a first-use hint. *(A stable demo user was dropped here too, then added in Task 11: one user per tab.)*

**Approaches**

| Choice | Options | Decision |
|---|---|---|
| Pinch | **A. Our own, in the gesture hook, feeding our zoom maths** / B. a library (`react-zoom-pan-pinch`) | **A**: the graded hard parts stay our own, testable code (same reason as pan and zoom) |
| Double-tap zoom | Add / **skip** | **Skip**: every tap would wait ~0.25s for a possible second tap, or the first tap opens a comment box and the second closes it |
| Bigger image on phones | **A. Smaller padding** / B. start zoomed in | **A**: the whole image stays visible; starting zoomed in hides part of it |
| Reply box focus | Always / **only where no on-screen keyboard pops up** | Planned as "not in the phone panel"; changed to "mouse is the main pointer" while building (below) |
| Resolved threads | **A. Faded pin with ✓** / B. hide them (as Figma does) | **A**: you still see what was discussed where on the image (at the time there was no comment list either; Task 11 added one, with resolved threads under Resolved) |
| Comments crash | **A. The existing banner** / B. its own message in the middle | **A**: one place for comment problems, with Retry; two messages can never stack |
| Where a drag pans | Anywhere on the canvas / **only from the image** | **Only from the image**: the background isn't the image, so dragging it shouldn't move it. Zoom isn't aimed at one spot, so it works anywhere |

**How**
- **Pure functions:**
  - `pinchStep(before, after)` (`lib/gesture.ts`) → `{ factor, center, dx, dy }`: zoom by the change in distance between the fingers, around their midpoint now, and pan by how far the midpoint moved.
  - `"pinch"` action in `viewReducer`: applies a pinch to the view at the pinch's start (pan, then `zoomAt` around the midpoint).
  - `getFitPadding(container)` (`lib/viewport.ts`) → 12 on phones, 32 otherwise. It's the default padding of `getFitScale` / `getImageRect`, so drawing, the pan limit and the reducer all switch together.
  - `isPhone(width)` (`lib/breakpoint.ts`) → `width < 640`, used by the panel and the padding.
  - `connectionMessage` gets `crashed`, the most serious state → `LOAD_FAILED` with Retry.
  - `isOnImage(point, rect)` (`lib/anchor.ts`) → whether a point is on the drawn image (reuses `screenToImage`'s check).
- **`useCanvasGestures`** (was `usePanDrag`) also tracks fingers on touch screens. A second finger starts a pinch (`onPinchStart`); each move reports the change since then (`onPinch`). The first finger's press is dropped, so it's never a tap. The pinch lasts until every finger is up. Mouse and pen work as before. A one-finger or mouse drag pans only if it started on the image or a pin (`canPanFrom`, which `CanvasViewport` builds from `isOnImage`); otherwise the press is dropped, so it's neither a pan nor a tap.
- **`useViewport`:** `startPinch` remembers the current view; `pinch(step)` dispatches the `"pinch"` action with it.
- **Pins:** `Pin` gets `autoFocus={hasMouse()}` and `data-resolved`; `PhonePin` gets `resolved` and `open` (→ `data-resolved`, `data-state`). CSS fades `[data-resolved]`, shows it at full strength on `:hover` / `[data-state="open"]`, and draws the ✓ with `::before`.
- **`page.tsx`:** the `ErrorBoundary` shows nothing (`fallback={null}`) and its `onError` sets `crashed`, passed to `ConnectionBanner`. The old `.error` text and CSS are removed.
- **CSS:** the frame is a `box-shadow` on the image (separate values in dark mode).
- **Tests:** `pinchStep` (spread 2×, pinch in, both fingers together, fingers starting on one point); `"pinch"` (2× around the centre, pan at the 400% limit, ignores earlier moves); `getFitPadding` (390 / 639 → 12, 640 / 1440 → 32) and the phone rect; `isPhone`; `connectionMessage` (crash, crash wins); `isOnImage` (on the image and its edges, the background, no image yet).

**Found while building (browser checks):**
- **Pinch is measured from where it started,** not move by move. Each finger's movement arrives as its own event; at the 400% limit a zoom-in was blocked but the zoom-out after it wasn't, so the image wobbled (~24px) and moved faster than the fingers. Now the view at the pinch's start is kept, and each move is applied to it (`"pinch"` action in `viewReducer`).
- **The gesture hook was renamed** from `usePanDrag` to `useCanvasGestures`: it now decides tap, pan or pinch.
- **The phone breakpoint has its own file,** `lib/breakpoint.ts` (`PHONE_BREAKPOINT = 640`, `isPhone`), with no imports. The panel and the fit padding both use it, so they switch at the same width, and the geometry code (`viewport.ts`) doesn't depend on the panel code. Replaces `usesPanel` / `PANEL_BREAKPOINT` from Task 6.
- **Resolving reaches other windows after ~5s** (Liveblocks' delivery; the pin only reads `thread.resolved`). New comments arrive faster.
- **The reply box is focused only with a mouse.** `FloatingThread`'s own `autoFocus` puts the cursor in it, now only when a mouse is the main pointer (`hasMouse`): on tablets and phones in landscape (which use the popup) it popped up the on-screen keyboard.
- **Phone pins are told when their thread is open** (`data-state="open"`, the attribute Liveblocks' popup sets on larger screens), so a resolved pin is at full strength while its panel is open.

## Task 11 — Improvements (agreed)

**Why:** with the core done, two gaps showed when using it with others. You can't tell who else is in the room or where they're looking, though Liveblocks is there for exactly that. And once you zoom in, comments off screen can't be found, and there's no way to point someone to one comment.

**What the user sees**
- **Who's online:** avatars of everyone in the room, top right of the canvas (up to 3, then "+N"; hover shows the name).
- **Live cursors:** other people's mouse cursors, each with a colour and their name. A cursor stays on the same spot of the image for everyone, whatever their screen size, zoom or pan. Phones show others' cursors but don't share one (a finger has no cursor).
- **"Writing here" pin:** while someone has a new-comment box open, others see a faded pin with their avatar at that spot. It goes when they send or cancel. Not for replies (the thread's pin is already there).
- **Comments sidebar,** docked on the right; the canvas gets narrower (zoom and pan are kept, as on any resize). A `Comments (N)` button (N = open threads) next to the avatars opens and closes it; it also has a × to close. Open at the start on screens 1024px and wider, closed on smaller ones, so the image isn't squeezed.
  - A filter (Open / Resolved / All, Open by default) and a search box.
  - One row per thread: author's avatar and name, when, the first comment's text (cut short), the reply count, ✓ if resolved. The open thread's row is highlighted.
  - Empty states: "No comments yet. Click the image to add one.", "No resolved comments.", "No comments match "…"."
  - **Phones:** the list opens in the bottom panel instead.
- **Fly-to:** clicking a row glides the image (about 0.25s) so the pin is in the middle, keeping the current zoom, and opens the thread. On phones the list closes and the pin glides to the middle of the space above the panel, where the thread opens.
- **Smooth zoom:** the +, − and Fit buttons glide the same way. Any drag, wheel or pinch stops a glide straight away. With "reduce motion" switched on in the system, it jumps instead.
- **Links to a comment:** "Copy link" on each row copies the page's address with `?thread=…` ("Link copied", or "Couldn't copy the link" if the browser refuses). Opening the link opens the sidebar, flies to the comment and opens it. If the comment has been deleted: "That comment no longer exists."
- **Errors:** the sidebar sits in the same error boundary as the comments layer, so a crash shows the existing "Couldn't load comments." banner. While connecting, the sidebar says "Loading comments…".

**Approaches**

| Choice | Options | Decision |
|---|---|---|
| How a cursor is shared | **A. As a fraction of the image, like pins** / B. in screen pixels (Liveblocks' examples) | **A**: B is wrong as soon as two people have different screens or zoom, the same problem pins solve |
| Cursor smoothness | Liveblocks' default (presence sent every 100ms) / **every 16ms** | **16ms** (Liveblocks' advice for cursors): at 100ms cursors jump |
| "Writing here" | New comments and replies / **new comments only** | **New only**: a reply's pin is already on screen |
| Where the sidebar sits | **A. Docked on the right, canvas narrower** / B. floating over the image | **A**: nothing hides under it, and resizing already keeps zoom and pan. Right, like Figma's comments |
| Fly-to zoom | Zoom in to the pin / **keep the current zoom** | **Keep**: changing zoom without being asked is disorienting |
| How the glide is drawn | **A. Our own frame-by-frame view update, with a pure easing function** / B. a CSS transition on the image | **A**: pins are positioned from the view, so they follow every frame; with B they'd lag behind the image. Testable |

**How**
- **Pure functions (with tests):**
  - `lib/presence.ts`: `cursorSpot(point, rect)` → where a screen point is on the image, as fractions; unlike `screenToImage`, also outside 0–1 (a cursor on the background still shows next to the image). `isSharedSpot(value)` → whether another user's presence holds usable numbers (finite, and no more than 10 image sizes away). `cursorColor(connectionId)` → a colour from a fixed palette, the same for that user everywhere.
  - `lib/flyTo.ts`: `viewShowing(spot, target, view, container, image)` → the view, at the same zoom, that puts `spot` at screen point `target` (canvas centre; on phones, the middle of the space above the panel), clamped like every view.
  - `lib/animation.ts`: `easeOutCubic(t)` and `viewBetween(from, to, t)` → the view partway through a glide. Pan and zoom change together, so a button zoom keeps the centre still all the way.
  - `lib/threadList.ts`: `filterThreads(threads, filter, query)` (filter, search, newest first), `commentText(body)` → a comment's plain text (Liveblocks' `stringifyCommentBody` is async), `threadLink(url, threadId)` → the link (keeps `exampleId`), `filterForLink(filter, resolved)` → the filter that shows a linked thread's row.
- **`viewReducer`** gets a `"set"` action (a whole view, clamped); **`useViewport`** gets `flyTo(spot, target)` and makes `zoomIn`, `zoomOut` and `fit` glide. A `useAnimatedView` hook runs the frames (`requestAnimationFrame`) and stops on any pan, zoom or pinch.
- **Liveblocks:** `Presence` type `{ cursor: Spot | null; writingAt: Spot | null }` in `liveblocks.config.ts`; `initialPresence` on `RoomProvider`; `throttle={16}` on `LiveblocksProvider`.
- **Components:** `Avatars`, `LiveCursors`, `WritingPins` (on top of the comments layer, `pointer-events: none`); `CommentsSidebar` and `ThreadRow`; the phone list reuses the bottom panel.
- **Layout:** `CanvasViewport` gets a `sidebar` slot, drawn next to the canvas inside the same `CanvasProvider` (so it shares the selection and `flyTo`). `RoomProvider` moves up in `page.tsx` to wrap both; it doesn't wait for anything itself, so the image still draws before Liveblocks connects.
- **Phones:** a thread opened by fly-to skips `useRevealPin`'s slide. The glide already puts the pin above the panel, and the slide (a pan) would stop the glide halfway.
- **Checked:** `RoomProvider` doesn't suspend. In Liveblocks 3.23 it enters the room in `useState`, connects in an effect and renders its children straight away; only the hooks inside it (`useThreads`, `useOthers`…) suspend, and those stay inside `ClientSideSuspense`.
- **Builder's call:** how pointer moves reach the cursor layer without re-rendering the canvas on every move; the sidebar's width; the palette; whether `?thread=` stays in the address after it's been opened; a second button press during a glide starts from where that glide was heading, so three quick "+" are three steps.

**Not in this task:** uploading images, follow mode, cursor chat, notifications.

**Found while building (browser checks):**
- **"Phone" is decided by the window's width, not the canvas's.** On a 900px laptop window the open sidebar leaves the canvas 580px wide, under the 640px phone breakpoint, so threads would have switched to the bottom panel. `CanvasViewport` now measures the whole layout and shares `phone` through `CanvasContext`; the comments layer and the list both use it. Without the sidebar the two widths are the same, so nothing else changes.
- **Fit glides** to the default view through the new `"set"` action, so the old `"fit"` action in `viewReducer` was removed.
- **One more empty state,** "No open comments.", for when every comment is resolved and the filter is on Open ("No comments yet" would be wrong there). The empty-state rule is a pure function, `emptyListText`, with tests.
- **On phones, opening the list closes an open thread** (and opening a thread or the comment box closes the list), so the bottom panel only ever holds one of them.
- **A link can load before its comment.** A link opened within about a second of the comment being written loads a list without it yet. The link now waits: it says "That comment no longer exists." and, if the comment then arrives, flies to it and drops the message. Closing the list stops the wait.
- **Rows show straight away:** each row loads its author's name and picture on its own (`useUser`, not the waiting version), so the list never waits for every user.
- **The "writing" pin is for show only:** it can't be clicked, focused with Tab, or read out by screen readers.
- **After sending, other windows have a ~1–2s gap** between the faded pin going and the real pin arriving (Liveblocks' delivery of new threads).
- **After the full review:** a cursor over a thread popup now stays visible to others (popups are drawn outside the canvas element, so moves are read from the whole window and kept while inside the canvas's box); the fit padding also follows the window's width; a fly-to during a zoom glide lands at the zoom that glide was heading to; the list doesn't redraw on every frame of a pan; a trackpad pinch over the sidebar no longer zooms the page; a row whose author can't be loaded says "Unknown user"; the "one thing in the phone's bottom panel" rule lives in one place (`CanvasViewport`'s `select` and `setSidebarOpen`); the link logic is its own hook (`useThreadLink`); no emojis in the UI.
- **One window was two people.** Liveblocks asks the sign-in route for a token twice at load (the live connection and loading the comments, at the same moment), and the route (from the Liveblocks example) picked a random user each time: the cursor and avatar showed one name, the comments another. Each tab now picks its user once, keeps it in `sessionStorage` (one tab, survives a reload) and sends it with every sign-in.
- **"Name is writing…"** now shows under the faded pin, and the writer's cursor is hidden meanwhile: right after the click it sits on the pin's corner and covered it.

## Task order

1. Image on the canvas, with load error handling
2. Pan
3. Zoom
4. Click-to-comment with image-relative anchoring, new room, pin dragging removed
5. Threads open inwards from edges
6. Phone bottom panel
7. Error handling (connection, failed send, startup)
8. Comment editing (optional), with a stable user (the stable user came in Task 11)
9. README: setup instructions, decisions, AI usage
10. Review fixes: pinch on touch screens, phone padding, image frame, reply focus, resolved pins, crash banner, tab title, pan only from the image
11. Improvements: who's online, live cursors, comments sidebar with fly-to, smooth zoom, links to comments

Each task with code gets its own short plan (`docs/plans/NN-task-name.md`). Tasks 8 and 9 have none: Task 8 needed no code of its own, and Task 9 is the README.

## Look

Follows the reference images (light grey background, white controls, Liveblocks' default comment styling) unless a task decided otherwise.
