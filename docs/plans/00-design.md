# Image Commenting App — Design

Status: big-picture decisions agreed; details marked **Open** are decided in each task's own brainstorm.

## Intent

A case-study submission (Part B): a React app where users click on an image to leave comments pinned to that exact spot, like commenting in Figma, with Liveblocks as the real-time collaboration layer. Several people can open the app at once and see each other's comments live.

The reviewers judge decisions and explanations most, especially the hard parts: **comments staying anchored through zoom and pan**, and **the thread flip near edges**. Every line must be explainable in a live walkthrough. So the hard parts are written by us, in small pure functions with unit tests, not hidden inside libraries.

## Goals

- Click anywhere on the image → a comment box opens at that exact spot → the comment is saved there and syncs to everyone in real time.
- Drag the image to pan; zoom in and out with controls.
- Pins stay on their exact spot on the image at every zoom level and while panning, for every user, on every screen size.
- Comment threads open inwards when the pin is close to an edge, so they never get clipped.
- Works on phones and desktops (responsive).
- Visible, helpful behaviour when things go wrong: lost connection, empty comment, image that won't load.
- Optional, planned: editing existing comments.

## Non-goals

- Multiple images, image upload, or switching images.
- Real login or user accounts.
- Pinch-to-zoom on touch screens (phones zoom with the buttons).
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
2. **Pin positions are stored relative to the image**, not the screen. Screen position is computed on every render from the stored image position plus the current pan and zoom. (Exact format — 0–1 fractions vs. image pixels — **Open, task 4**; fractions recommended.)
3. **Clicking the image adds a comment.** No `+` button or comment mode. A drag pans; a click (pointer moved less than a few pixels) opens the comment box. If a thread or comment box is already open, a click only closes it. The starter's `+` button and placing mode are removed.
4. **Pin dragging is removed** (not in the brief; conflicts with panning). `@dnd-kit` goes away.
5. **Threads open inwards from any nearby edge**: near the right edge → open to the left; near the bottom → grow upwards; and so on. Implemented by our own pure function choosing `FloatingThread`'s `side` and `align`. (Exact rule and thresholds — **Open, task 5**.)
6. **Phones show threads in a bottom panel** that slides up, keeping the pin visible above it (as Figma's mobile app does). Larger screens use the popup beside the pin. Breakpoint around 640px (**Open, task 6** to confirm).
7. **New Liveblocks room name** (keeping the `liveblocks:examples:` prefix so the auth route still allows it), so old screen-pixel comments don't load.
8. **Tests:** unit tests for the pure logic (coordinate conversion, zoom/pan maths, edge rule, comment validation). Tool: Vitest (**Open, first task with logic**).

## Task 1 — Image on the canvas (agreed)

- One fixed image in `app/public/` (chosen by the user).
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
- Press and drag anywhere on the canvas (mouse, finger or pen) → the image follows 1:1. Release → it stops where it is (no momentum).
- Cursor: `grab` over the canvas, `grabbing` while dragging.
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
- Out of scope: keyboard shortcuts, pinch on phone touchscreens (phones use the buttons).

**Approach** — one sensible way, building on task 2: new actions on the existing `viewReducer`, so zoom is pure and testable like pan. A library or CSS `zoom` would bypass the view state that pins (task 4) read from.

**How**
- `zoomAt(factor, point)` reducer action: new zoom = old × factor, clamped to 25%–400%; with `k = newZoom / oldZoom`, the pan becomes `pan × k + (point − centre) × (1 − k)` per axis — this keeps the image point under `point` still. Buttons pass the container centre (so pan just scales by `k`). Then `clampPan`.
- `fit` action → the default view.
- Wheel: a native `wheel` listener with `passive: false` (React's `onWheel` can't prevent the page zoom), `preventDefault()`, factor from a pure helper based on `deltaY` (trackpad pinch arrives as `ctrlKey` + wheel and gets a higher sensitivity).
- `ZoomControls` component; rendered by `CanvasViewport` on top of the comments layer.
- **Tests:** the zoom actions and the wheel-factor helper.

## Task order

1. Image on the canvas, with load error handling
2. Pan
3. Zoom
4. Click-to-comment with image-relative anchoring, new room, pin dragging removed
5. Threads open inwards from edges
6. Phone bottom panel
7. Error handling (connection, failed send, startup)
8. Comment editing (optional), with a stable user
9. README: setup instructions, decisions, AI usage

Each task gets its own short plan (`docs/plans/NN-task-name.md`) right before it is built.

## Open — decided in each task's brainstorm

- **Task 2–3:** zoom limits and step size; which point stays fixed when zooming (view centre for buttons); whether to add mouse-wheel/trackpad zoom; where the controls sit and how they look.
- **Task 4:** stored position format; click-vs-drag threshold.
- **Task 5:** exact edge rule (image edge vs. visible area vs. both) and thresholds.
- **Task 6:** breakpoint; panel height; how the pin stays visible above the panel.
- **Task 7:** connection banner wording and states; how failed sends are shown; startup error page; whitespace-only comments.
- **Task 8:** how the user is kept stable so they can edit their own comments (user picker recommended).
- **Look:** follow the reference images (light grey background, white controls, Liveblocks default comment styling) unless a task decides otherwise.
