# Task 5 — Threads open inwards: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A thread or new-comment box opens right and down from its pin, and flips left and/or up when it wouldn't fit before the screen edge. Long threads get a max height with a scrolling comments list.

> **Changed while building:** the edges are the **image's**, not the screen's (see "Follow-up: the image's edges" at the end). `choosePlacement(pin, image)` takes the drawn image's `Rect`, so threads open over the image. The screen-edge version below was built first and then replaced.

**Architecture:** One pure function, `choosePlacement(pin, area)`, decides the `side` and `align` that Liveblocks' `FloatingThread` / `FloatingComposer` already accept. The canvas size is added to the canvas context so the comments layer can pass it in. A few lines of CSS cap the thread's height.

**Tech Stack:** React 19, TypeScript strict, Liveblocks 3 (`@liveblocks/react-ui`, Radix popovers inside), Vitest.

**Spec:** `docs/plans/00-design.md` (section "Task 5 — Threads open inwards").

## Global Constraints

- Run commands from `app/`. TypeScript strict, no `any`. Logic in pure functions.
- **Never commit.** The user commits after verifying; give them the commands.
- Edges are the **visible canvas area** (canvas size), not the image.
- The rule uses **fixed sizes**, never the measured popup size.
- Constants (in `lib/placement.ts`):
  - `POPUP_WIDTH = 350`: Liveblocks' `--lb-floating-thread-size`; the composer is also 350.
  - `POPUP_MAX_HEIGHT = 400`
  - `PIN_SIZE = 32`: `CommentPin`, as measured in the browser.
  - `POPUP_GAP = 6`: Liveblocks' `sideOffset`.
  - `EDGE_MARGIN = 10`: Liveblocks' collision padding. Ours matches it, so whenever our pick fits, Radix's own dodging never fires.
- Geometry (as measured): the pin's top-left is at `pin`.
  - `side: "right"`: the popup's left edge is at `pin.x + PIN_SIZE + POPUP_GAP`.
  - `side: "left"`: the popup's right edge is at `pin.x - POPUP_GAP`.
  - `align: "start"`: the popup's top lines up with `pin.y`, and it grows down.
  - `align: "end"`: the popup's bottom lines up with `pin.y + PIN_SIZE`, and it grows up.
- If neither direction fits, pick the one with more room: right room = `area.width - (pin.x + PIN_SIZE)` vs left room = `pin.x`; down room = `area.height - pin.y` vs up room = `pin.y + PIN_SIZE`. A tie goes to right/down.

## Review Focus

1. **Thread switches sides while panning.** Drag an open thread's pin towards the right edge; it should flip to the left exactly when it would no longer fit, and never get clipped. Manual check 3.
2. **New-comment box near the bottom-right corner** opens left and up, and its reply box is fully visible. Manual check 2.
3. **Long thread** (5+ comments, or long ones): stops at about 400px, the comments scroll, and the reply box stays visible at the bottom. Manual check 4.
4. **Short window** (height < 420px): the thread still fits on screen thanks to the lower cap. Manual check 5.
5. **Pin exactly on the limit** stays right/down (`<=`, not `<`). Test in Task 1.

---

### Task 1: `choosePlacement` (tests first)

**Files:**
- Create: `app/src/lib/placement.ts`
- Test: `app/src/lib/placement.test.ts`

**Interfaces:**
- Consumes: `Point`, `Size` from `lib/viewport.ts`.
- Produces:
  ```ts
  export type Placement = { side: "left" | "right"; align: "start" | "end" };
  export function choosePlacement(pin: Point, area: Size): Placement;
  ```
  plus the five exported constants above.

- [x] **Step 1: Write the 6 failing tests** in `placement.test.ts`. Use `area = { width: 1280, height: 800 }`.
  - `"opens right and down in the middle"`: `{ x: 640, y: 400 }` → `{ side: "right", align: "start" }`.
  - `"opens left near the right edge"`: `{ x: 1100, y: 200 }` → `side: "left"`, `align: "start"`.
  - `"grows up near the bottom"`: `{ x: 300, y: 700 }` → `side: "right"`, `align: "end"`.
  - `"opens left and up in the bottom-right corner"`: `{ x: 1100, y: 700 }` → `{ side: "left", align: "end" }`.
  - `"picks the side with more room when neither fits"`: `area = { width: 500, height: 300 }`.
    - `{ x: 300, y: 50 }` → `side: "left"` (300 left vs 168 right) and `align: "start"` (250 down vs 82 up).
    - `{ x: 100, y: 200 }` → `side: "right"`, `align: "end"`.
  - `"stays right and down exactly on the limit"`: the pin is at the exact limit on both axes, built from the constants:
    - `x = area.width - EDGE_MARGIN - POPUP_WIDTH - POPUP_GAP - PIN_SIZE` (= 882)
    - `y = area.height - EDGE_MARGIN - POPUP_MAX_HEIGHT` (= 390)
    - → `{ side: "right", align: "start" }`. One pixel more on x → `"left"`.

- [x] **Step 2: Run** `npx vitest run src/lib/placement.test.ts`. Expected: it fails because the module doesn't exist.

- [x] **Step 3: Implement** `choosePlacement` in `lib/placement.ts`. Write one small helper per axis, using the geometry from Global Constraints. Add a short comment per rule, plain enough to explain live.

- [x] **Step 4: Run** `npx vitest run`. Expected: all tests pass (42 old + 6 new = 48).

### Task 2: Wire it into the popups, and cap the thread height

**Files:**
- Modify: `app/src/components/CanvasContext.tsx`: add `area: Size | null` to `CanvasState` (the canvas size, null until measured).
- Modify: `app/src/components/CanvasViewport.tsx`: put `containerSize` in the context value as `area`, and add it to the `useMemo` dependencies.
- Modify: `app/src/components/CommentsCanvas.tsx`: return `null` if `!rect || !area`. For each pin, compute `position` once and pass `placement={choosePlacement(position, area)}`. Do the same for `NewCommentPin`.
- Modify: `app/src/components/Pin.tsx` and `app/src/components/NewCommentPin.tsx`:
  - add a `placement: Placement` prop
  - pass `side={placement.side}` and `align={placement.align}`
  - remove the "task 5" comment in `Pin`
- Modify: `app/src/styles/globals.css`, next to `.comment-pin`:
  - `.lb-floating-thread`: `max-height: min(400px, calc(100dvh - 20px))` (matches `POPUP_MAX_HEIGHT` and `EDGE_MARGIN` on both sides), plus a column flex layout.
  - `.lb-thread-comments`: scrolls (`overflow-y: auto`, `min-height: 0`).
  - `.lb-thread-composer`: doesn't shrink.
  - Check the real DOM in the browser: the two must be direct children of `.lb-floating-thread`. If not, adjust the selectors.

**Interfaces:**
- Consumes: `choosePlacement`, `Placement` (Task 1).
- Produces: `CanvasState.area: Size | null`.

- [x] **Step 1: Make the changes above.**
- [x] **Step 2: Run** `npx tsc --noEmit` and `npx vitest run`. Expected: no type errors, 48 tests pass.
- [x] **Step 3: Browser checks** (`npm run dev`), at 1280×800 and at phone size:
  1. Click in the middle: the box opens right and down, as before.
  2. Click near the right edge: the box opens left. Near the bottom: it grows up, with its bottom lined up with the pin. In the bottom-right corner: left and up.
  3. Open a thread, then pan its pin towards the right and bottom edges: it switches sides and is never clipped. It stays open throughout.
  4. A thread with many comments stops at ~400px, the comments scroll, and the reply box stays visible.
  5. Make the window very short (< 420px high): the thread still fits on screen.
  6. Zoom in so the image runs past the screen: the edge rule follows the screen, not the image.
- [x] **Step 4: Update docs.**
  - Add a line to `CLAUDE.md` Architecture: "**Thread direction decided by our own `choosePlacement`** (fixed sizes, screen edges); Radix's own collision dodging is left on as a backup but never needed."
  - Note anything found in the browser in the design doc's Task 5 section.
- [x] **Step 5: Hand over commit commands** to the user (docs, then lib + tests, then wiring + CSS).

---

## Follow-up: the image's edges

**Goal:** threads open inwards from the edges of the **image**, so they open over the image: right and down, unless they wouldn't fit inside the image; then left and/or up.

**Changes**
- `lib/placement.ts`: `choosePlacement(pin, image)` takes where the image is drawn (`Rect`, canvas pixels) instead of the canvas size. Room is measured to the image's edges:
  - right room = `image.x + image.width - (pin.x + PIN_SIZE)`, left room = `pin.x - image.x`
  - down room = `image.y + image.height - pin.y`, up room = `pin.y + PIN_SIZE - image.y`
  - Same sizes and thresholds as before; if neither way fits, the way with more room (a tie goes to right/down).
- `lib/placement.test.ts`: the same cases, measured against an image that doesn't start at the canvas's corner, plus:
  - a small image in a big window (zoomed out): a pin near the image's right edge opens left, although the window has room;
  - an image bigger than the window (zoomed in): the image's edges decide, not the window's.
- `components/CommentsCanvas.tsx`: pass `rect` instead of `area`.
- `components/CanvasContext.tsx`: update the `area` comment (no longer used for the direction).
- Docs: Task 5 in `00-design.md`, the `CLAUDE.md` lines, `AI_USAGE.md` wording.

**Window edges (zoomed in):** the image runs past the window, so the rule can pick a way that crosses the window's edge. Liveblocks' own dodging (Radix, always on) keeps the popup on screen: near the right edge it flips it left, near the bottom it slides it up. No code needed.

**Checks**
- [x] New tests fail first, then pass; `npx tsc --noEmit` clean.
- [x] Browser (`npm run dev`, desktop size):
  1. Default zoom: a pin near the image's right edge opens left; near its bottom it grows up.
  2. Zoomed out: a pin near the image's right edge still opens left, over the image.
  3. Zoomed in: near the window's right edge the thread opens left; near the window's bottom it slides up and stays fully visible.
- [x] Hand over commit commands.
