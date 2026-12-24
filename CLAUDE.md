# CLAUDE.md

## Workflow
- Work on one task at a time: brainstorm → plan → implement.
- Plans are written to `docs/plans/NN-task-name.md` before implementation starts.
- Make small, focused commits with clear messages.
- Never run `git commit` or `git push`. At a commit point, show the exact commands; the user decides then and there whether to run them.

## Understanding
- Explain what each change does and why — every line must be explainable in a live walkthrough.
- Prefer simple, readable code over clever code.
- When there are multiple reasonable approaches, present them with a recommendation instead of silently picking one.

## Secrets
- Never read, print, or commit `.env`, `.env.local`, or any file containing API keys.
- Only `.env.example` (no real values) may be committed.

## Architecture
Decisions are recorded here as they are made, with a one-line reason.

- **Pan/zoom built in-house** (no library): a `useViewport` hook + CSS transform, maths in pure functions — the graded "hard parts" must be our own, testable code.
- **Click on the image adds a comment** (no "+" button / comment mode); if a thread or composer is open, a click only closes it.
- **Pin dragging removed** — not in the brief; a drag on the image (or a pin) pans, and a drag on the background does nothing. Wheel and pinch zoom from anywhere on the canvas (over the sidebar a trackpad pinch does nothing, rather than zooming the page).
- **Cursor shows what a click does:** a pin-shaped comment cursor over the image (a click comments, a drag pans), the normal arrow around it (nothing happens there), the closed hand while dragging.
- **Threads open inwards from any nearby edge of the image** (left/right and up/down), not only the right edge.
- **Phones (< ~640px): threads open in a bottom panel**; larger screens use a popup beside the pin (as Figma does).
- **Window resize keeps the user's zoom and pan**; 100% zoom = image fitted to the screen (fit is a base scale, user zoom multiplies it).
- **Phones (< 640px) fit the image with 12px padding** (32px elsewhere), so the image is as big as possible on a narrow screen.
- **Image renders independently of Liveblocks**; only pins/threads wait for the connection (`RoomProvider` wraps the canvas but doesn't suspend; only the `ClientSideSuspense` parts wait).
- **One demo user per browser tab** (picked once, kept in `sessionStorage`, sent with every sign-in): Liveblocks asks for a token more than once at load (the live connection and the comments), and a random user per request made one window two people.
- **Live cursors are shared as 0–1 fractions of the image** (presence `cursor`, like pins), sent every 16ms; phones don't share one.
- **Pins stored as 0–1 fractions of the image** (`{ x, y }` thread metadata); screen position computed on every render by `imageToScreen` — independent of screen size, zoom and pan.
- **Taps, drags and pinches decided in `useCanvasGestures`** (≤ 5px = tap); what is open (one thread or the comment box) is a single `Selection` owned by `CanvasViewport` and shared via context.
- **Pinch-to-zoom on touch screens** (two fingers zoom around their midpoint and pan), measured from where the pinch started so it can't wobble at the zoom limits; no double-tap zoom, because it would delay every tap.
- **Comments sidebar docked on the right** (the canvas narrows, zoom and pan kept as on any resize), open at the start on screens ≥ 1024px; phones show the list in the bottom panel. "Phone" (bottom panel, 12px fit padding) is decided by the window's width (not the canvas's), so opening the sidebar never switches a laptop to phone mode.
- **Links to a comment** (`?thread=…`) open the sidebar, fly to it and open it; a deleted one says so.
- **Glides are our own** (`requestAnimationFrame` + pure `easeOutCubic`/`viewBetween`, 250ms), so pins follow every frame; any drag, wheel or pinch stops one; reduced motion jumps.
- **Open threads/boxes stay open while panning and zooming**; only a tap or Esc closes them (Liveblocks' close-on-outside-press is ignored during a press).
- **Resolved threads keep their pin, faded with a ✓** (you still see what was discussed where on the image; the list shows them under Resolved).
- **Thread direction decided by our own `choosePlacement`** (fixed sizes, the image's edges, so threads open over the image); Radix's own collision dodging stays on for the window's edges (it keeps threads on screen when zoomed in).
- **Phones (< 640px) use our own `CommentPanel`**, portalled to `<body>` (outside the canvas's touch/wheel handling) and showing Liveblocks' plain `Thread`/`Composer`; when it opens, the image slides up once (`revealOffset`) so the pin stays above it.
- **Errors:** connection problems → one `ConnectionBanner` at the top (image keeps working); a failed new comment keeps its text in the box (`draft` on the selection). Offline sends are stopped before sending (`canSend`: Liveblocks status + `navigator.onLine`), because Liveblocks drops offline sends without reporting them. A crash in the comments layer shows in the same banner (`Couldn't load comments.` + Retry). Retry reloads the page.
- **New Liveblocks room name** (keeping the `liveblocks:examples:` prefix) so old screen-pixel comments don't load.
- **Sign-in creates the room first** (`getOrCreateRoom` in the auth route, `liveblocks:examples:` rooms only), so the first visit to a new room isn't stuck with a disabled comment box.

## Code standards
- TypeScript strict; no `any`.
- Small, focused components with a single responsibility.
- Keep logic (coordinate maths, zoom/pan, positioning rules, validation) in pure functions, separate from components, so it can be unit tested.
- Handle errors visibly in the UI (e.g. connection failure, empty comment, image load failure) — no silent failures.
- Add unit tests for pure logic.
