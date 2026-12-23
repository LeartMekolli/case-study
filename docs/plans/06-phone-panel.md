# Task 6 — Phone bottom panel: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On screens narrower than 640px, a thread or new comment opens in a panel fixed to the bottom of the screen. The image slides up once so the pin stays visible above the panel.

**Architecture:**
- Two pure functions (`usesPanel`, `revealOffset`) hold the rules.
- On phones, `CommentsCanvas` draws pins as plain `CommentPin` buttons and renders a new `CommentPanel`. The panel shows Liveblocks' plain `Thread` / `Composer` for the current selection.
- The panel is portalled to `document.body`, so the canvas's `touch-action: none` and wheel-zoom listener don't block scrolling inside it.
- `panBy` is shared through the canvas context for the one-time reveal.

**Tech Stack:** React 19 (`createPortal`), TypeScript strict, Liveblocks 3 (`Thread`, `Composer`, `CommentPin` from `@liveblocks/react-ui`), Vitest.

**Spec:** `docs/plans/00-design.md` (section "Task 6 — Phone bottom panel").

## Global Constraints

- Run commands from `app/`. TypeScript strict, no `any`. Logic in pure functions.
- **Never commit.** The user commits after verifying; give them the commands.
- `PANEL_BREAKPOINT = 640`: the panel is used when `width < 640`.
- Panel: full width, at most **half the screen** tall (`50dvh`), as tall as its content, slides up. Long threads scroll inside it, and the reply box stays visible.
- `revealOffset` assumes the panel's **maximum** height (its top edge is at `areaHeight / 2`). `REVEAL_MARGIN = 16`. `PIN_SIZE` comes from `lib/placement.ts`.
- The reveal happens **once per opening**. Later pans and zooms don't move the image automatically, and closing doesn't move it back.
- Ways to close: the ✕ button, a tap on the image (the existing tap rule), and Esc.
- Screens 640px and wider: completely unchanged (task 5 popups).

## Review Focus

1. **Scrolling a long thread in the panel with a finger.** It must scroll the panel, not pan the image. That's why the panel is portalled out of `.canvas-viewport` (`touch-action: none` applies to descendants). Manual check 4.
2. **Tapping inside the panel** (text box, reactions, ✕, empty padding) must never pan, close the panel or open a new comment. `.comment-panel` is added to `INTERACTIVE` in `usePanDrag`. React events bubble through portals, so this check is still needed. Manual check 5.
3. **Tapping a second pin while the panel is open** switches the panel to that thread, as on desktop where clicking another pin opens it. Manual check 3.
4. **Rotating or resizing across 640px with something open:** it switches between panel and popup without losing the selection. Manual check 7.
5. **The phone keyboard** must not cover the text box. Checked in phone mode; the user checks on a real phone. Manual check 6.

---

### Task 1: `usesPanel` and `revealOffset` (tests first)

**Files:**
- Create: `app/src/lib/panel.ts`
- Test: `app/src/lib/panel.test.ts`

**Interfaces:**
- Consumes: `PIN_SIZE` from `lib/placement.ts`.
- Produces:
  ```ts
  export const PANEL_BREAKPOINT = 640;
  export const REVEAL_MARGIN = 16;
  export function usesPanel(width: number): boolean;
  export function revealOffset(pinY: number, areaHeight: number): number; // ≥ 0, pixels to move the image up
  ```

- [x] **Step 1: Write the failing tests** in `panel.test.ts`:
  - `"uses the panel below 640px"`: `usesPanel(639)` → `true`, `usesPanel(390)` → `true`, `usesPanel(640)` → `false`.
  - `"doesn't move the image when the pin is above the panel"`: `revealOffset(100, 800)` → `0`.
  - `"moves the image up so the pin clears the panel"`: `revealOffset(500, 800)` → `148`. The panel's top is at 400, the pin's bottom at 532, and with a 16px margin that's 532 + 16 − 400.
  - `"stops exactly at the limit"`: `revealOffset(352, 800)` → `0` (352 + 32 + 16 = 400), and `revealOffset(353, 800)` → `1`.
- [x] **Step 2: Run** `npx vitest run src/lib/panel.test.ts`. Expected: it fails because the module doesn't exist.
- [x] **Step 3: Implement** both functions in `lib/panel.ts`, each with a one-line comment explaining the rule.
- [x] **Step 4: Run** `npx vitest run`. Expected: all tests pass (48 + 4 = 52).

### Task 2: The panel, the phone pins and the reveal

**Files:**
- Modify: `app/src/components/CanvasContext.tsx`: add `panBy: (dx: number, dy: number) => void` to `CanvasState`.
- Modify: `app/src/components/CanvasViewport.tsx`: put `panBy` (from `useViewport`) into the context value and its `useMemo` dependencies.
- Modify: `app/src/hooks/usePanDrag.ts`: add `.comment-panel` to `INTERACTIVE`.
- Create: `app/src/components/CommentPanel.tsx`:
  - Props: `{ selection: Exclude<Selection, null>; onClose: () => void }`.
  - Renders through `createPortal(..., document.body)` an `<aside className="comment-panel">` containing:
    - a ✕ `<button aria-label="Close comments">` that calls `onClose`
    - for `kind: "thread"`: Liveblocks `<Thread thread={…} />`, finding the thread with `useThreads()` by id
    - for `kind: "new"`: `<Composer metadata={{ x: spot.x, y: spot.y }} onComposerSubmit={onClose} autoFocus />`
  - A `keydown` listener on `document`: Escape → `onClose`.
  - If the thread isn't found (for example, deleted), render nothing; `dropDeletedThread` already clears the selection.
- Create: `app/src/components/PhonePin.tsx`: `{ thread, position, onSelect }` → `<CommentPin>` with the same `corner`, `className` and `transform` as `Pin`, and `onClick={onSelect}`. No popup.
- Modify: `app/src/components/CommentsCanvas.tsx`:
  - `const phone = usesPanel(area.width)`.
  - If `phone`, each thread renders a `PhonePin` (`onSelect` → `select({ kind: "thread", id })`). For a new comment, render only a pin marker at the spot: a `CommentPin` with `useSelf` as `NewCommentPin` does, with no composer. Then render `<CommentPanel selection={selection} onClose={() => select(null)} />` when the selection isn't null.
  - Otherwise, render exactly what's there today.
  - **Reveal:** add a `revealed` ref holding the last selection that was revealed. In an effect on `[selection, phone, rect, area, threads, panBy]`:
    - if `phone`, the selection isn't null and `selection !== revealed.current`:
      - find the pin's screen y: from `selection.spot` for a new comment, or from the thread's metadata via `imageToScreen`
      - call `panBy(0, -revealOffset(y, area.height))` if the offset is greater than 0
      - set `revealed.current = selection`
    - if the selection is null, reset `revealed.current = null`
- Modify: `app/src/styles/globals.css`:
  - `.comment-panel`: `position: fixed; left: 0; right: 0; bottom: 0; max-height: 50dvh;`, a column flex layout, a white background, rounded top corners, a shadow, a z-index above the zoom bar and the badge, `touch-action: auto`, and a slide-up keyframe animation (about 200ms).
  - The ✕ button: at least 40px, top-right.
  - Inside the panel, use the same scrolling rules as task 5 for `.lb-thread-comments` (scrolls, `min-height: 0`, children `flex-shrink: 0`) and keep the composer from shrinking. Extend the task 5 selectors to `.comment-panel` rather than copying them.

**Interfaces:**
- Consumes: `usesPanel`, `revealOffset` (Task 1); `imageToScreen` (`lib/anchor`); `Selection`, `dropDeletedThread` (`lib/selection`).
- Produces: `CanvasState.panBy`.

- [x] **Step 1: Make the changes above.**
- [x] **Step 2: Run** `npx tsc --noEmit` and `npx vitest run`. Expected: no errors, 52 tests pass.
- [x] **Step 3: Browser checks** (phone mode, 390×844, touch), plus desktop at 1280×800:
  1. Tap the image in its lower half: the panel slides up with the comment box focused, and the image slides up so the new pin sits above the panel. Send: the panel closes and the pin stays.
  2. Tap a pin: the panel shows its thread, and the pin ends up above the panel.
  3. With the panel open, tap another pin: the panel switches to that thread.
  4. A long thread scrolls inside the panel with a finger, the image doesn't move, and the reply box is visible.
  5. Tapping the text box, the reactions and the panel's padding never closes the panel or pans. ✕ closes it, and a tap on the image closes it.
  6. The keyboard (phone mode) doesn't cover the text box.
  7. Resize from 390 to 1280 with a thread open: it becomes the popup (and back again).
  8. Desktop: the popups behave exactly as in task 5.
- [x] **Step 4: Update docs.** Add a `CLAUDE.md` Architecture line for the phone panel (portalled bottom panel, plain Liveblocks components, one-time reveal) and note any browser findings in the design doc's Task 6 section.
- [x] **Step 5: Hand over commit commands** (docs, then lib + tests, then components + CSS).
