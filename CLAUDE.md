# CLAUDE.md

## Workflow
- Work on one task at a time: brainstorm → plan → implement.
- Plans are written to `docs/plans/NN-task-name.md` before implementation starts.
- Make small, focused commits with clear messages.
- Never commit or push unless explicitly asked.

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
- **Pin dragging removed** — not in the brief; a drag on the canvas always pans.
- **Threads open inwards from any nearby edge** (left/right and up/down), not only the right edge.
- **Phones (< ~640px): threads open in a bottom panel**; larger screens use a popup beside the pin (as Figma does).
- **Window resize keeps the user's zoom and pan**; 100% zoom = image fitted to the screen (fit is a base scale, user zoom multiplies it).
- **Image renders independently of Liveblocks**; only pins/threads wait for the connection.
- **Pins stored as 0–1 fractions of the image** (`{ x, y }` thread metadata); screen position computed on every render by `imageToScreen` — independent of screen size, zoom and pan.
- **Taps vs drags decided in `usePanDrag`** (≤ 5px = tap); what is open (one thread or the comment box) is a single `Selection` owned by `CanvasViewport` and shared via context.
- **Open threads/boxes stay open while panning and zooming**; only a tap or Esc closes them (Liveblocks' close-on-outside-press is ignored during a press).
- **Thread direction decided by our own `choosePlacement`** (fixed sizes, screen edges); Radix's own collision dodging stays on as a backup but isn't needed when ours fits.
- **Phones (< 640px) use our own `CommentPanel`**, portalled to `<body>` (outside the canvas's touch/wheel handling) and showing Liveblocks' plain `Thread`/`Composer`; when it opens, the image slides up once (`revealOffset`) so the pin stays above it.
- **New Liveblocks room name** (keeping the `liveblocks:examples:` prefix) so old screen-pixel comments don't load.

## Code standards
- TypeScript strict; no `any`.
- Small, focused components with a single responsibility.
- Keep logic (coordinate maths, zoom/pan, positioning rules, validation) in pure functions, separate from components, so it can be unit tested.
- Handle errors visibly in the UI (e.g. connection failure, empty comment, image load failure) — no silent failures.
- Add unit tests for pure logic.
