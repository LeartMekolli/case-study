# Task 2 — Pan: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Drag anywhere on the canvas (mouse, finger, pen) to move the image, keeping at least 80px of it on screen.

**Architecture:** View state moves up into a new parent, `CanvasViewport`, which owns the container size, the view (`useViewport` → `useReducer` over `{ zoom, panX, panY }`) and the image rect, and passes the rect down to `ImageCanvas`. Drags are caught on `CanvasViewport`'s root (so drags over the comments layer count too) by a `usePanDrag` hook using pointer events. The 80px limit is a pure `clampPan` function; the reducer is pure too, so both are unit tested.

> **Changed later:** Task 10 made a drag pan only when it starts on the image (or a pin); a drag on the background does nothing, and the background shows the normal arrow instead of the open hand. `usePanDrag` became `useCanvasGestures`.

**Tech Stack:** React 19 (`useReducer`, pointer events, pointer capture), TypeScript strict, Vitest.

**Spec:** `docs/plans/00-design.md` (section "Task 2 — Pan").

## Global Constraints

- App lives in `app/`; run commands from `app/`.
- TypeScript strict, no `any`; logic in pure functions, components thin.
- Never read, print, or commit `.env` / `.env.local`. **Never commit** — the user commits piece by piece.
- Minimum visible image: **80px** on each axis. Stored pan is always clamped.
- Only the primary pointer pans (left mouse button / first finger); others ignored.
- Cursor: `grab` over the canvas, `grabbing` while dragging. Canvas has `touch-action: none`.
- No zoom, keyboard panning or momentum. Starter pins don't follow the pan (fixed in task 4).
- Image still renders independently of Liveblocks.

## Review Focus

1. **A click without movement** on the starter's `+` button, the placing overlay, the composer or a thread must still work → pointer capture starts only once the pointer actually moves, and drags never start on buttons/inputs/Liveblocks UI. Verified manually in Task 2.
2. **Right-click or a second finger** → no pan. Verified manually in Task 2.
3. **Drag interrupted** (released outside the window, phone gesture cancelled) → drag ends, cursor not stuck on `grabbing`. Handled by `pointercancel` + capture; verified manually in Task 2.
4. **Window shrinks after panning to the edge** → image re-clamped, still reachable. Reducer `clamp` test in Task 1 + manual check.
5. **Drawn image smaller than 80px** → limit shrinks to the image's size so the whole image stays visible (no inverted limits). `clampPan` test in Task 1.

---

### Task 1: `clampPan` + `viewReducer` (pure logic, tests)

**Files:**
- Modify: `app/src/lib/viewport.ts` (add `MIN_VISIBLE`, `clampPan`)
- Create: `app/src/lib/viewReducer.ts`
- Test: `app/src/lib/viewport.test.ts` (add `clampPan` tests), `app/src/lib/viewReducer.test.ts`

**Interfaces:**
- Consumes: `Size`, `View`, `DEFAULT_VIEW`, `getImageRect` from `viewport.ts`.
- Produces:
  ```ts
  // viewport.ts
  export const MIN_VISIBLE = 80;
  export function clampPan(view: View, container: Size, image: Size, minVisible?: number): View;
  // viewReducer.ts
  export type ViewAction =
    | { type: "panBy"; dx: number; dy: number; container: Size; image: Size }
    | { type: "clamp"; container: Size; image: Size };
  export function viewReducer(view: View, action: ViewAction): View;
  ```
  `image` is always the image's **natural** size (as in `getImageRect`); the drawn size is derived inside.

- [x] **Step 0: PAUSE — agree with the user how many tests to write.** Proposed set below (8). Explain each in plain terms; adjust the list to what they choose.

- [x] **Step 1: Write the failing tests**

Shared numbers (default padding 32): container `1064×864`, image `2000×1600` → fitted to `1000×800`, centred at `x=32, y=32`. So with zoom 1, `panX` must stay within `±952` and `panY` within `±752`.

```ts
// viewport.test.ts — add
describe("clampPan", () => {
  const container = { width: 1064, height: 864 };
  const image = { width: 2000, height: 1600 };

  it("leaves a pan inside the limits unchanged", () => {
    expect(clampPan({ zoom: 1, panX: 100, panY: -50 }, container, image)).toEqual({ zoom: 1, panX: 100, panY: -50 });
  });
  it("stops the image 80px before leaving on the right/bottom", () => {
    expect(clampPan({ zoom: 1, panX: 5000, panY: 5000 }, container, image)).toEqual({ zoom: 1, panX: 952, panY: 752 });
  });
  it("stops the image 80px before leaving on the left/top", () => {
    expect(clampPan({ zoom: 1, panX: -5000, panY: -5000 }, container, image)).toEqual({ zoom: 1, panX: -952, panY: -752 });
  });
  it("accounts for zoom (bigger image, wider limits)", () => {
    // zoom 2 → drawn 2000×1600
    expect(clampPan({ zoom: 2, panX: 5000, panY: 0 }, container, image).panX).toBe(1452);
  });
  it("keeps a tiny image fully visible instead of 80px", () => {
    // zoom 0.05 → drawn 50×40, smaller than 80px
    expect(clampPan({ zoom: 0.05, panX: 5000, panY: 5000 }, container, image)).toEqual({ zoom: 0.05, panX: 507, panY: 412 });
  });
});
```

```ts
// viewReducer.test.ts
describe("viewReducer", () => {
  const container = { width: 1064, height: 864 };
  const image = { width: 2000, height: 1600 };

  it("panBy moves the view by the drag distance", () => {
    expect(viewReducer(DEFAULT_VIEW, { type: "panBy", dx: 10, dy: -20, container, image })).toEqual({ zoom: 1, panX: 10, panY: -20 });
  });
  it("panBy never goes past the limit", () => {
    expect(viewReducer(DEFAULT_VIEW, { type: "panBy", dx: 5000, dy: 0, container, image }).panX).toBe(952);
  });
  it("clamp pulls the image back when the window shrinks", () => {
    // smaller window 564×464 → drawn 500×400 at x=32 → panX limit 452
    const view = { zoom: 1, panX: 900, panY: 0 };
    expect(viewReducer(view, { type: "clamp", container: { width: 564, height: 464 }, image }).panX).toBe(452);
  });
});
```

- [x] **Step 2: Run tests to verify they fail** — `npm test` → FAIL (`clampPan` / `./viewReducer` not found).

- [x] **Step 3: Implement `clampPan`** in `viewport.ts`.

Get the drawn rect at pan 0 (`getImageRect(container, image, { ...view, panX: 0, panY: 0 })` → base `x, y, width, height`). Per axis, the visible minimum is `m = min(minVisible, drawnSize)`. Allowed image left edge: from `m − width` to `container.width − m`; convert to pan by subtracting the base `x`, then clamp `view.panX` into that range. Same for y. Zoom is returned unchanged.

- [x] **Step 4: Implement `viewReducer`** in `viewReducer.ts`: `panBy` → `clampPan({ ...view, panX: view.panX + dx, panY: view.panY + dy }, ...)`; `clamp` → `clampPan(view, ...)`.

- [x] **Step 5: Run tests** — `npm test` → all pass (10 existing + new). `npx tsc --noEmit` → no errors.

---

### Task 2: `CanvasViewport`, drag handling, wiring

**Files:**
- Create: `app/src/hooks/useViewport.ts`
- Create: `app/src/hooks/usePanDrag.ts`
- Create: `app/src/components/CanvasViewport.tsx`
- Modify: `app/src/components/ImageCanvas.tsx` (receives `rect`; no longer measures)
- Modify: `app/src/app/page.tsx` (renders `CanvasViewport` around the Liveblocks part)
- Modify: `app/src/styles/globals.css` (`.app` → `.canvas-viewport`, cursor, `touch-action`)

**Interfaces:**
- Consumes: `viewReducer`, `ViewAction` (Task 1); `getImageRect`, `DEFAULT_VIEW`, `Rect`, `Size`, `View`; `useElementSize`; `useImage`.
- Produces:
  ```ts
  // hooks/useViewport.ts — view state; re-clamps whenever the container size changes
  export function useViewport(container: Size | null, image: Size): { view: View; panBy: (dx: number, dy: number) => void };
  // hooks/usePanDrag.ts — pointer handling only; knows nothing about the view
  export function usePanDrag(onPan: (dx: number, dy: number) => void): {
    isDragging: boolean;
    handlers: {
      onPointerDown: React.PointerEventHandler;
      onPointerMove: React.PointerEventHandler;
      onPointerUp: React.PointerEventHandler;
      onPointerCancel: React.PointerEventHandler;
    };
  };
  // components/CanvasViewport.tsx
  export function CanvasViewport(props: { image: { src: string; size: Size }; children: React.ReactNode }): JSX.Element;
  // components/ImageCanvas.tsx (changed)
  export function ImageCanvas(props: { src: string; rect: Rect | null }): JSX.Element;
  ```

- [x] **Step 1: `useViewport`** — `useReducer(viewReducer, DEFAULT_VIEW)`. `panBy` dispatches `panBy` (no-op while `container` is null). A `useEffect` on `container` dispatches `clamp`.

- [x] **Step 2: `usePanDrag`**
  - `onPointerDown`: ignore if `!e.isPrimary`, if `e.button !== 0`, or if the target is interactive — `(e.target as Element).closest("button, a, input, textarea, select, [contenteditable='true'], .lb-root")` (`.lb-root` = every Liveblocks UI component, incl. pins and composer). Otherwise remember `pointerId` and last `clientX/Y` in a ref. **Don't capture yet.**
  - `onPointerMove`: only for the remembered `pointerId`. Compute `dx/dy` from the last position; if non-zero and not yet dragging → `setPointerCapture(pointerId)`, `isDragging = true`. Call `onPan(dx, dy)`, update last position.
  - `onPointerUp` / `onPointerCancel` (same `pointerId`): release capture if held, clear the ref, `isDragging = false`.
  - Comment at the top: why capture is delayed (a press without movement must stay a normal click for buttons, the composer and, in task 4, click-to-comment).

- [x] **Step 3: `CanvasViewport`** — root `<div className="canvas-viewport" data-dragging={isDragging || undefined} ref={containerRef} {...handlers}>`; owns `useElementSize`, `useViewport(containerSize, image.size)`, `usePanDrag(panBy)`; computes `rect = containerSize ? getImageRect(containerSize, image.size, view) : null`; renders `<ImageCanvas src={image.src} rect={rect} />` then `children`.

- [x] **Step 4: `ImageCanvas`** — drop `useElementSize` and the `size` prop; take `rect: Rect | null`; render `PlacedImage` when `rect` is non-null and status isn't `error`. Everything else (loading/error/Retry, `useImage`) unchanged.

- [x] **Step 5: `page.tsx`** — replace `<div className="app">` + `<ImageCanvas …/>` with `<CanvasViewport image={CANVAS_IMAGE}>` wrapping the existing `RoomProvider` block. Keep the two explanatory comments (image outside the room; comments layer on top).

- [x] **Step 6: CSS** — rename `.app` → `.canvas-viewport` (same rules) and add `cursor: grab; touch-action: none;`, plus `.canvas-viewport[data-dragging] { cursor: grabbing; }`.

- [x] **Step 7: Type-check and tests** — `npx tsc --noEmit` → no errors; `npm test` → all pass.

- [x] **Step 8: Manual verification** (user; `npm run dev`)
  1. Drag the image with the mouse → follows 1:1; release → stays. Cursor is an open hand, closed while dragging.
  2. Drag far in each direction → stops with ~80px of image showing; dragging back responds immediately.
  3. Pan to an edge, then make the window smaller → image is pulled back into reach.
  4. Right-click drag → no pan. Drag, move outside the browser window, release → drag ends, cursor back to open hand.
  5. Open an existing comment thread or the composer → clicking its buttons works, and selecting text in it doesn't pan. (The starter's `+` button is removed in task 4; it only needs to not break before then.)
  6. DevTools phone mode: one-finger drag pans; the page doesn't scroll or zoom.
  7. Loading/error/Retry still work (block the image request in DevTools → Network).

