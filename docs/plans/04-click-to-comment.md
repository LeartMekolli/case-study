# Task 4 — Click-to-comment with image anchoring: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Click on the image to add a comment at that spot; pins are stored as fractions of the image and stay on their spot through pan, zoom and resize.

**Architecture:** Three pure modules (`anchor`, `selection`, `gesture`) hold the maths and rules. `usePanDrag` learns to tell a tap from a drag. `CanvasViewport` owns the selection ("what is open") and shares it with the rect through a small context. The Liveblocks side (`CommentsCanvas`, `Pin`, `NewCommentPin`) keeps Liveblocks' `FloatingThread` / `FloatingComposer` / `CommentPin`, positioned by our maths and opened/closed by our selection.

**Tech Stack:** React 19, TypeScript strict, Liveblocks 3 (`@liveblocks/react-ui`), Vitest.

**Spec:** `docs/plans/00-design.md` (section "Task 4 — Click-to-comment with image anchoring").

## Global Constraints

- Run commands from `app/`. TypeScript strict, no `any`. Logic in pure functions.
- **Never commit** — the user commits after verifying; give them the commands.
- Stored metadata: `{ x, y }` as **0–1 fractions of the image**; `zIndex` removed.
- Room id: `liveblocks:examples:image-comments`.
- Tap threshold: **5px** total distance from the press (exactly 5 is still a tap).
- Clicks outside the image do nothing. Taps only add comments once the image has **loaded**.
- If anything is open, a tap only closes it (unsent text discarded). One thing open at a time.
- Only a tap (or Esc) closes an open thread/box. Pan, wheel/pinch zoom and zoom buttons keep it open.
- After sending, the box closes and the new pin shows closed.
- Pins: Liveblocks `CommentPin` with `corner="top-left"` (its tip is the anchored spot), constant size at every zoom, not draggable; a drag starting on a pin pans.

## Review Focus

1. **Click that closes a thread must not also open a new box.** Radix closes on press; our tap fires on release. Covered by the press guard (Task 3) + `nextSelection` test "closes only" (Task 1) + manual check 4.
2. **Shaky tap on a phone** (moves 1–5px) → a comment box, not a pan. Test in Task 1 (`exceedsTapThreshold`), manual check 7.
3. **Pins after zoom/pan/resize, and on a second window of a different size** → same spot on the image. Round-trip test in Task 1, manual checks 2–3.
4. **Click right on the image's edge / 1px outside** → edge opens a box, outside does nothing. Tests in Task 1.
5. **Drag that starts on a pin** → pans, does not open the thread. Manual check 6 (relies on pointer capture redirecting the click to the canvas).

---

### Task 1: Pure logic — anchoring, tap rule, tap threshold (tests first)

**Files:**
- Create: `app/src/lib/anchor.ts`, `app/src/lib/selection.ts`, `app/src/lib/gesture.ts`
- Test: `app/src/lib/anchor.test.ts`, `app/src/lib/selection.test.ts`, `app/src/lib/gesture.test.ts`

**Interfaces — produces:**
```ts
// anchor.ts
/** A spot on the image as fractions: 0 = left/top edge, 1 = right/bottom edge. */
export type Spot = { x: number; y: number };
export function imageToScreen(spot: Spot, rect: Rect): Point;
export function screenToImage(point: Point, rect: Rect): Spot | null; // null: outside, or empty rect
// selection.ts
export type Selection = null | { kind: "new"; spot: Spot } | { kind: "thread"; id: string };
export function nextSelection(current: Selection, point: Point, rect: Rect | null): Selection; // rect null = image not loaded
// gesture.ts
export const TAP_THRESHOLD = 5;
export function exceedsTapThreshold(start: Point, current: Point, threshold?: number): boolean;
```
(`Point`, `Rect` come from `lib/viewport.ts`.)

- [x] **Step 0: PAUSE — agree the number of tests with the user** (proposed 13 below).

- [x] **Step 1: Write the failing tests.** Image drawn at `rect = { x: 100, y: 50, width: 1000, height: 800 }`.

```ts
// anchor.test.ts
it("places a spot on the drawn image", () => {
  expect(imageToScreen({ x: 0.5, y: 0.25 }, rect)).toEqual({ x: 600, y: 250 });
});
it("places the corners on the image's corners", () => {
  expect(imageToScreen({ x: 0, y: 0 }, rect)).toEqual({ x: 100, y: 50 });
  expect(imageToScreen({ x: 1, y: 1 }, rect)).toEqual({ x: 1100, y: 850 });
});
it("follows the image when it is panned", () => {
  const panned = { ...rect, x: rect.x + 30, y: rect.y - 20 };
  expect(imageToScreen({ x: 0.5, y: 0.25 }, panned)).toEqual({ x: 630, y: 230 });
});
it("turns a click into a spot on the image", () => {
  expect(screenToImage({ x: 600, y: 250 }, rect)).toEqual({ x: 0.5, y: 0.25 });
});
it("accepts clicks exactly on the edges", () => {
  expect(screenToImage({ x: 100, y: 50 }, rect)).toEqual({ x: 0, y: 0 });
  expect(screenToImage({ x: 1100, y: 850 }, rect)).toEqual({ x: 1, y: 1 });
});
it("ignores clicks outside the image", () => {
  expect(screenToImage({ x: 99, y: 250 }, rect)).toBeNull();
  expect(screenToImage({ x: 600, y: 851 }, rect)).toBeNull();
});
it("ignores clicks when the image has no size", () => {
  expect(screenToImage({ x: 100, y: 50 }, { x: 100, y: 50, width: 0, height: 0 })).toBeNull();
});
it("a clicked spot is drawn back exactly where it was clicked, at any zoom and pan", () => {
  const r = getImageRect({ width: 1064, height: 864 }, { width: 2000, height: 1600 }, { zoom: 2.5, panX: -120, panY: 40 });
  const spot = screenToImage({ x: 400, y: 300 }, r)!;
  const back = imageToScreen(spot, r);
  expect(back.x).toBeCloseTo(400);
  expect(back.y).toBeCloseTo(300);
});
```

```ts
// selection.test.ts
const onImage = { x: 600, y: 250 };
it("tap on the image with nothing open → opens the box there", () => {
  expect(nextSelection(null, onImage, rect)).toEqual({ kind: "new", spot: { x: 0.5, y: 0.25 } });
});
it("tap outside the image → nothing", () => {
  expect(nextSelection(null, { x: 10, y: 10 }, rect)).toBeNull();
});
it("tap while a thread or the box is open → only closes it", () => {
  expect(nextSelection({ kind: "thread", id: "th_1" }, onImage, rect)).toBeNull();
  expect(nextSelection({ kind: "new", spot: { x: 0.1, y: 0.1 } }, onImage, rect)).toBeNull();
});
it("tap before the image has loaded → nothing", () => {
  expect(nextSelection(null, onImage, null)).toBeNull();
});
```

```ts
// gesture.test.ts
it("movement up to 5px is still a tap", () => {
  expect(exceedsTapThreshold({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(false); // exactly 5
});
it("movement over 5px is a drag", () => {
  expect(exceedsTapThreshold({ x: 0, y: 0 }, { x: 4, y: 4 })).toBe(true); // ≈ 5.66
});
```

- [x] **Step 2: Run tests → FAIL** (`npm test`).
- [x] **Step 3: Implement.** Short comments, explainable line by line.
  - `imageToScreen`: `rect.x + spot.x × rect.width`, same for y.
  - `screenToImage`: `null` if `rect.width <= 0 || rect.height <= 0`; fractions `(point − rect.origin) / rect.size`; `null` if either is outside `[0, 1]`.
  - `nextSelection`: `current !== null → null`; `rect === null → null`; else `screenToImage` → `{ kind: "new", spot }` or `null`.
  - `exceedsTapThreshold`: `Math.hypot(dx, dy) > threshold`.
- [x] **Step 4: Run tests → all pass**; `npx tsc --noEmit` clean.

Suggested commit (user): `feat: add image anchoring, tap rule and tap threshold with tests`

---

### Task 2: Taps, image status and selection in the canvas

No visible change yet except: tiny movements no longer pan. Tapping sets the selection (checked in Task 3).

**Files:**
- Modify: `app/src/hooks/usePanDrag.ts`, `app/src/components/CanvasViewport.tsx`, `app/src/components/ImageCanvas.tsx`, `app/src/hooks/useImage.ts` (export the return type)
- Create: `app/src/components/CanvasContext.tsx`

**Interfaces:**
- Consumes: `exceedsTapThreshold`, `nextSelection`, `Selection` (Task 1).
- Produces:
```ts
// usePanDrag.ts
export function usePanDrag(onPan: (dx: number, dy: number) => void, onTap: (point: Point) => void):
  { isDragging: boolean; handlers: { onPointerDown; onPointerMove; onPointerUp; onPointerCancel } };
// useImage.ts
export type ImageState = ReturnType<typeof useImage>;
// ImageCanvas.tsx — useImage is lifted out
export function ImageCanvas(props: { image: ImageState; rect: Rect | null }): JSX.Element;
// CanvasContext.tsx
export type CanvasState = { rect: Rect | null; selection: Selection; select: (s: Selection) => void };
export const CanvasProvider: React.Provider<CanvasState | null>;
export function useCanvas(): CanvasState; // throws if used outside CanvasViewport
```

- [x] **Step 1: `usePanDrag`.**
  - The tracked pointer stores its start point, last point, `dragging: boolean` and `fromPin: boolean`.
  - `onPointerDown`: still ignore non-primary / non-left presses. Ignore presses inside `INTERACTIVE` **unless** inside `.lb-comment-pin` (pins are Liveblocks buttons with `.lb-root`; a drag from a pin must pan). Set `fromPin`.
  - `onPointerMove`: while not dragging, return until `exceedsTapThreshold(start, current)`; then set pointer capture, `setIsDragging(true)`, `dragging = true`. Pan by `current − last` (last starts at the press, so the first pan includes the threshold distance and the image doesn't lag behind the pointer).
  - `onPointerUp`: if not dragging and not `fromPin` → `onTap(point)`, with `point = client − currentTarget.getBoundingClientRect().left/top` (canvas coordinates, same as `getImageRect`). A pin tap is left to the pin's own click (it opens the thread).
  - `onPointerCancel`: end without a tap.
  - Update the doc comment (threshold, taps, pins).
- [x] **Step 2: Lift `useImage`.** `CanvasViewport` calls `useImage(image.src)` and passes it to `ImageCanvas` as `image`; `ImageCanvas` no longer calls it. Export `ImageState` from `useImage.ts`.
- [x] **Step 3: `CanvasContext`.** `createContext<CanvasState | null>(null)`; `useCanvas` throws `"useCanvas must be used inside CanvasViewport"` when null.
- [x] **Step 4: `CanvasViewport`.**
  - `const [selection, select] = useState<Selection>(null)`.
  - `onTap = (point) => select(current => nextSelection(current, point, imageState.status === "loaded" ? rect : null))` (functional update; `rect` is the current one).
  - Pass `onTap` to `usePanDrag`. Wrap `children` in `<CanvasProvider value={{ rect, selection, select }}>` (memoise the value with `useMemo`).
- [x] **Step 5: Checks.** `npx tsc --noEmit`; `npm test`. Quick browser check: pan still works; a press with a tiny wobble no longer pans; image loading/error/Retry unchanged.

Suggested commit (user): `feat: detect taps vs drags and share the selection with the comments layer`

---

### Task 3: Comments layer — pins on the image, click-to-comment, starter removed

**Files:**
- Create: `app/src/components/Pin.tsx`, `app/src/components/NewCommentPin.tsx`, `app/src/hooks/usePressGuard.ts`
- Rewrite: `app/src/components/CommentsCanvas.tsx`
- Modify: `app/liveblocks.config.ts`, `app/src/app/page.tsx`, `app/src/styles/globals.css`, `app/package.json` (via npm)
- Delete: `app/src/components/PlaceThreadButton.tsx`, `app/src/components/DraggableThread.tsx`, `app/src/hooks.ts`
- Docs: `AI_USAGE.md`, `CLAUDE.md` (Architecture lines)

**Interfaces:**
- Consumes: `useCanvas` (Task 2), `imageToScreen`, `Spot`, `Selection` (Task 1).
- Produces:
```ts
// usePressGuard.ts
export function usePressGuard(): () => boolean; // true while a press is in progress (and just after it)
// Pin.tsx
export function Pin(props: { thread: ThreadData; position: Point; open: boolean; onOpenChange: (open: boolean) => void }): JSX.Element;
// NewCommentPin.tsx
export function NewCommentPin(props: { spot: Spot; position: Point; onOpenChange: (open: boolean) => void; onSubmit: () => void }): JSX.Element;
```

- [x] **Step 1: Metadata and room.** `ThreadMetadata` → `{ x: number; y: number }` with a comment "fractions of the image, 0–1". `page.tsx`: room `liveblocks:examples:image-comments`.
- [x] **Step 2: `usePressGuard`.** A ref, plus document listeners in the **capture** phase: `pointerdown` → `true`; `pointerup` / `pointercancel` → `setTimeout(() => false, 0)`. Comment why: Radix dismisses popovers on `pointerdown` (mouse) or on the `click` after `pointerup` (touch); the timeout keeps the guard up until that click has passed. Remove listeners on unmount.
- [x] **Step 3: `Pin`.** `<FloatingThread thread open onOpenChange side="right">` (task 5 replaces `side`) wrapping `<CommentPin userId={thread.comments[0]?.userId} corner="top-left" className="comment-pin" style={{ transform: translate(position) }} />`.
- [x] **Step 4: `NewCommentPin`.** `<FloatingComposer open metadata={spot} onOpenChange onComposerSubmit={onSubmit}>` wrapping a `CommentPin` (current user via `useSelf(me => me.id)`, `corner="top-left"`, same positioning).
- [x] **Step 5: `CommentsCanvas`.** Reads `useThreads()`, `useCanvas()`, `usePressGuard()`. Returns `null` while `rect` is null. Renders `<div className="comments-layer">` with a `Pin` per thread (`position = imageToScreen(thread.metadata, rect)`, `open = selection is this thread`) and, when `selection.kind === "new"`, a `NewCommentPin`. One handler shape for both:
  - `onOpenChange(true)` → select that thread (a pin click; switching from another open thing is allowed).
  - `onOpenChange(false)` → ignore if `isPressing()` (our tap rule closes); otherwise (Esc) → `select(null)`.
  - `NewCommentPin.onSubmit` → `select(null)` (pin shows closed).
- [x] **Step 6: CSS.** `.comments-layer { position: absolute; inset: 0; pointer-events: none; }`; `.comment-pin { position: absolute; top: 0; left: 0; pointer-events: auto; }`. Remove the `z-index: 1` (and its comment) from `.image-canvas-message`.
- [x] **Step 7: Remove the starter.** Delete `PlaceThreadButton.tsx`, `DraggableThread.tsx`, `src/hooks.ts`; `npm uninstall @dnd-kit/core`; `grep -rn "dnd-kit\|useMaxZIndex\|zIndex" src` → nothing.
- [x] **Step 8: Checks.** `npx tsc --noEmit`; `npm test`; `npm run build`.
- [x] **Step 9: Manual verification (user), `npm run dev`, two browser windows of different sizes.**
  1. Click on the image → box opens at that spot; send → pin appears there, closed, in both windows.
  2. Zoom (buttons, wheel, pinch) and pan → every pin stays on its spot; resize the window → same.
  3. The second window (different size/zoom) shows the pins on the same spots of the image.
  4. With a thread or box open, click the image → it only closes (no new box). Typed text is gone.
  5. With a thread/box open, pan and zoom (incl. buttons) → it stays open and follows its pin; Esc closes it.
  6. Drag starting on a pin → pans, thread does not open. Click a pin → thread opens; click another pin → that one opens instead.
  7. Phone size in DevTools: tap the image → box opens; a slightly shaky tap still opens it; a real drag pans.
  8. Click the grey area outside the image → nothing. Image error → Retry still clickable.
  9. Empty send is blocked by Liveblocks (send button disabled) — note for task 7.
- [x] **Step 10: Docs.** `AI_USAGE.md`: a short entry for task 4 decisions (stay open while panning; CSS vs own functions; Radix closing on press). `CLAUDE.md` Architecture: "Pins stored as 0–1 fractions of the image", "Taps detected by `usePanDrag` (5px), selection owned by `CanvasViewport`".

Suggested commits (user): `feat: anchor comment pins to the image and add click-to-comment` (the starter removal goes in the same commit: the old pins can't be removed without the new ones replacing them), then `docs: add task 4 design and plan`.


## Follow-up: the cursor

**Goal:** the cursor shows what a click does. A click on the image adds a comment, so the image shows a comment cursor. The area around the image only pans, so it keeps the open hand.

| Where | Cursor |
|---|---|
| On the image | comment cursor: an empty pin, whose pointed top-left corner is the click point |
| Grey area around the image | open hand (`grab`), unchanged |
| While dragging, anywhere | closed hand (`grabbing`) |
| On a pin | pointer (Liveblocks' own), unchanged |
| Zoom bar | unchanged |

**Changes**
- `styles/globals.css`:
  - `.image-canvas img`: `cursor: url("data:image/svg+xml,…") 1 1, crosshair;`. The SVG is a 24px pin drawn like Liveblocks' empty `CommentPin`: white, dark outline, round except the pointed top-left corner. The hotspot `1 1` is the tip of that corner. Pins are anchored by the same corner (`corner="top-left"`), so a new pin lands exactly where the cursor's tip was. `crosshair` is the fallback if the browser can't show the SVG.
  - `.canvas-viewport[data-dragging]` and everything inside it: `cursor: grabbing`, so a drag that starts on the image (or a pin) shows the closed hand instead of the pin cursor.
  - Update the comment above `.canvas-viewport`.
- `CLAUDE.md` Architecture: one line, "Cursor shows what a click does".
- No TypeScript changes and no new tests: it's CSS only, with nothing to unit-test.

> **Changed later:** Task 10 made the grey area around the image the normal arrow, because a drag there no longer pans.

**Not changed:** phones have no cursor. While a thread is open, a click on the image only closes it, but the image still shows the comment cursor.

**Checks**
- [x] `npx tsc --noEmit` and `npm test` (64 pass, unchanged).
- [x] Browser (user, `npm run dev`, Chrome and Safari):
  1. Hover the image → pin cursor; hover the grey area → open hand.
  2. Click the image → the new pin's pointed corner lands exactly where the cursor's tip was.
  3. Drag starting on the image → closed hand while dragging, pin cursor again after letting go.
  4. Hover a pin → pointer; hover the zoom bar → normal arrow.
- [x] Hand over the commit command.
