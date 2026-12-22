# Task 3 — Zoom: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Zoom with buttons (−, %, +, Fit) and with mouse wheel / trackpad pinch, keeping the right point still and the pan limit intact.

**Architecture:** Two new actions on the existing pure `viewReducer` (`zoomAt`, `fit`); a pure wheel-factor helper; a `useWheelZoom` hook attaching a non-passive native `wheel` listener; a presentational `ZoomControls` component. `CanvasViewport` wires them together.

**Tech Stack:** React 19, TypeScript strict, Vitest.

**Spec:** `docs/plans/00-design.md` (section "Task 3 — Zoom").

## Global Constraints

- Run commands from `app/`. TypeScript strict, no `any`. Logic in pure functions.
- **Never commit** — the user commits after verifying.
- `MIN_ZOOM = 0.25`, `MAX_ZOOM = 4`, `ZOOM_STEP = 1.25`. 100% = fitted. Display = `Math.round(zoom × 100)%`.
- Buttons zoom around the container centre; wheel/pinch around the cursor.
- After every zoom, `clampPan` (80px) is applied.
- Controls bottom-right, buttons ≥ 40px, disabled at the limits, with `aria-label`s.
- Pinch/ctrl+wheel on the canvas must not zoom the browser page.

## Review Focus

1. **Zoom at a limit** (400% then `+`, wheel past 400%) → zoom stays at the limit and the image doesn't jump (pan unchanged). Test in Task 1.
2. **Zooming out near an edge** → the image is pulled back into reach. Test in Task 1.
3. **Trackpad pinch / ctrl+wheel** → the image zooms, the page doesn't. Manual in Task 2.
4. **Wheel with `deltaMode` lines** (some mice/Firefox report lines, not pixels) → still a sensible zoom speed. Helper test in Task 1.
5. **Clicking the zoom buttons** → never starts a pan. Manual (buttons are excluded by `usePanDrag`).

---

### Task 1: Zoom logic (pure, tests)

**Files:**
- Modify: `app/src/lib/viewport.ts` (add `Point`, `MIN_ZOOM`, `MAX_ZOOM`, `ZOOM_STEP`)
- Modify: `app/src/lib/viewReducer.ts` (add `zoomAt`, `fit`)
- Create: `app/src/lib/wheelZoom.ts`
- Test: `app/src/lib/viewReducer.test.ts`, `app/src/lib/wheelZoom.test.ts`

**Interfaces — produces:**
```ts
// viewport.ts
export type Point = { x: number; y: number };
export const MIN_ZOOM = 0.25, MAX_ZOOM = 4, ZOOM_STEP = 1.25;
// viewReducer.ts — ViewAction gains:
| { type: "zoomAt"; factor: number; point: Point; container: Size; image: Size } // point in container coords
| { type: "fit" }
// wheelZoom.ts
export function getWheelZoomFactor(e: { deltaY: number; deltaMode: number; ctrlKey: boolean }): number;
```

- [ ] **Step 0: PAUSE — agree the number of tests with the user** (proposed 8 below).

- [ ] **Step 1: Write the failing tests**

Same numbers as task 2: container `1064×864` (centre `532, 432`), image `2000×1600`, fitted `1000×800`.

```ts
// viewReducer.test.ts — add
const at = (factor: number, x: number, y: number) =>
  ({ type: "zoomAt", factor, point: { x, y }, container, image }) as const;

it("zooms around the screen centre: pan scales with the zoom", () => {
  expect(viewReducer({ zoom: 1, panX: 100, panY: -40 }, at(1.25, 532, 432))).toEqual({ zoom: 1.25, panX: 125, panY: -50 });
});
it("zooms around the cursor: the point under it stays still", () => {
  // cursor 300px right of centre, zoom ×2 → pan moves 300px left
  expect(viewReducer(DEFAULT_VIEW, at(2, 832, 432))).toEqual({ zoom: 2, panX: -300, panY: 0 });
});
it("doesn't zoom past 400% (and the image doesn't move)", () => {
  expect(viewReducer({ zoom: 4, panX: 50, panY: 0 }, at(1.25, 832, 432))).toEqual({ zoom: 4, panX: 50, panY: 0 });
});
it("doesn't zoom below 25%", () => {
  expect(viewReducer({ zoom: 0.25, panX: 0, panY: 0 }, at(0.8, 532, 432)).zoom).toBe(0.25);
});
it("pulls the image back into reach after zooming out near an edge", () => {
  // at the right limit (952); zoom ×0.5 at the right edge → 742 wanted, limit at 50% is 702
  expect(viewReducer({ zoom: 1, panX: 952, panY: 0 }, at(0.5, 1064, 432)).panX).toBe(702);
});
it("fit resets to 100%, centred", () => {
  expect(viewReducer({ zoom: 3, panX: 400, panY: -200 }, { type: "fit" })).toEqual(DEFAULT_VIEW);
});
```

```ts
// wheelZoom.test.ts
it("scrolling up zooms in, down zooms out, no scroll does nothing", () => {
  expect(getWheelZoomFactor({ deltaY: -100, deltaMode: 0, ctrlKey: false })).toBeGreaterThan(1);
  expect(getWheelZoomFactor({ deltaY: 100, deltaMode: 0, ctrlKey: false })).toBeLessThan(1);
  expect(getWheelZoomFactor({ deltaY: 0, deltaMode: 0, ctrlKey: false })).toBe(1);
});
it("treats line-based scrolling like pixels (×16)", () => {
  expect(getWheelZoomFactor({ deltaY: -1, deltaMode: 1, ctrlKey: false })).toBeCloseTo(
    getWheelZoomFactor({ deltaY: -16, deltaMode: 0, ctrlKey: false }));
});
```

- [ ] **Step 2: Run tests → FAIL** (`npm test`).

- [ ] **Step 3: Implement**
  - `zoomAt`: `newZoom = clamp(view.zoom × factor, MIN_ZOOM, MAX_ZOOM)`; `k = newZoom / view.zoom`; per axis `pan' = pan × k + (point − containerSize/2) × (1 − k)`; return `clampPan(...)`. Comment the formula: it keeps the image point under `point` still.
  - `fit`: return `DEFAULT_VIEW`.
  - `getWheelZoomFactor`: pixels = `deltaY × (deltaMode === 1 ? 16 : 1)`; `return Math.exp(-pixels × (ctrlKey ? 0.01 : 0.002))`. Comment: pinch arrives as ctrl+wheel with small deltas, hence the higher sensitivity.

- [ ] **Step 4: Run tests → all pass**; `npx tsc --noEmit` clean.

---

### Task 2: Wheel listener, controls, wiring

**Files:**
- Create: `app/src/hooks/useWheelZoom.ts`, `app/src/hooks/useMergedRef.ts`, `app/src/components/ZoomControls.tsx`
- Modify: `app/src/hooks/useViewport.ts`, `app/src/components/CanvasViewport.tsx`, `app/src/styles/globals.css`

**Interfaces:**
```ts
// useViewport — returns additionally:
zoomAt(factor: number, point: Point): void;  // no-op until measured
zoomIn(): void;  zoomOut(): void;            // ZOOM_STEP / 1/ZOOM_STEP at the container centre
fit(): void;
// useWheelZoom — attaches a non-passive wheel listener to the element
export function useWheelZoom<T extends HTMLElement>(onZoom: (factor: number, point: Point) => void): React.RefCallback<T>;
// useMergedRef — lets one element take two callback refs (size + wheel)
export function useMergedRef<T>(first: React.RefCallback<T>, second: React.RefCallback<T>): React.RefCallback<T>; // both must be stable
// ZoomControls — presentational only
export function ZoomControls(props: { zoom: number; onZoomIn(): void; onZoomOut(): void; onFit(): void }): JSX.Element;
```

- [ ] **Step 1: `useViewport`** — add the four functions above (dispatching `zoomAt` / `fit`).
- [ ] **Step 2: `useWheelZoom`** — in the ref callback: `addEventListener("wheel", handler, { passive: false })`; handler calls `preventDefault()`, computes the point as `clientX/Y − element.getBoundingClientRect().left/top`, calls `onZoom(getWheelZoomFactor(e), point)`; cleanup removes it. Keep the latest `onZoom` in a ref so the listener isn't re-attached on every render.
- [ ] **Step 3: `useMergedRef`** — calls each ref with the element and returns a cleanup that runs their cleanups.
- [ ] **Step 4: `ZoomControls`** — `<div className="zoom-controls">` with buttons `−` (`aria-label="Zoom out"`, disabled at `MIN_ZOOM`), the `%` label, `+` (`aria-label="Zoom in"`, disabled at `MAX_ZOOM`), `Fit` (`aria-label="Fit image to screen"`). Plain comparisons for the disabled checks: the reducer clamps the zoom to exactly `MIN_ZOOM`/`MAX_ZOOM`.
- [ ] **Step 5: `CanvasViewport`** — `ref={useMergedRef(containerRef, wheelRef)}`; render `<ZoomControls …/>` after `children` so it sits on top.
- [ ] **Step 6: CSS** — `.zoom-controls`: absolute, `right/bottom: 16px`, white bar, shadow like `.image-canvas-message`, buttons ≥ 40px, disabled state greyed; `cursor: default` on the bar so the grab hand doesn't show over it.
- [ ] **Step 7: Checks** — `npx tsc --noEmit`; `npm test`.
- [ ] **Step 8: Manual verification (user)**
  1. `+`/`−` zoom around the screen centre; the % updates; buttons disable at 400% / 25%.
  2. `Fit` returns to 100%, centred.
  3. Mouse wheel and trackpad pinch zoom around the cursor; the browser page itself never zooms.
  4. Pan still works at any zoom; zoom out near an edge → image stays reachable.
  5. Clicking the controls never pans; the cursor over them is a normal pointer.
  6. Phone size in DevTools: controls fit, are tappable, and don't cover too much.

---

**After this plan:** update `.context/progress.md`; give the user commit commands (logic+tests, then controls+wiring, then docs).
