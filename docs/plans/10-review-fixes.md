# Task 10 — Review fixes: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix what the app review found: pinch-to-zoom on touch screens, a bigger image on phones, a visible image frame, focus in the reply box, faded resolved pins, a proper error banner when comments crash, a real tab title, and panning only from the image.

**Architecture:**
- Pinch: `usePanDrag` becomes `useCanvasGestures`, the one hook that decides what a press on the canvas means (tap, pan or pinch). The maths of one pinch step is a pure function, `pinchStep` in `lib/gesture.ts`, and it feeds the existing `panBy` and `zoomAt`.
- Phone padding: `getFitPadding(container)` in `lib/viewport.ts` becomes the default padding of `getFitScale` and `getImageRect`, so every caller (render, clamp, reducer) switches at the same 640px breakpoint as the phone panel.
- The comments-crash message goes through the existing `connectionMessage` rule, so only one banner ever shows.

> **Changed while building** (details in `00-design.md`, Task 10, "Found while building"):
> - Pinch isn't fed into `panBy`/`zoomAt` move by move. The hook calls `onPinchStart()` when the second finger lands, then `onPinch(step)` with the change since then, and `useViewport` applies it to the view at the start (`"pinch"` action in `viewReducer`). Move by move, the image wobbled at the 400% limit.
> - The reply box is focused only when a mouse is the main pointer (`hasMouse` in `Pin.tsx`); on touch screens it would pop up the keyboard.
> - Phone pins get `data-state="open"` while their thread is in the panel, so a resolved pin shows at full strength there too.
> - The plan was renamed from 08 to 10: `00-design.md` already uses 8 and 9.
> - Task 2 uses `isPhone` from a new `lib/breakpoint.ts` instead of `usesPanel` from `panel.ts` (which was removed), so `viewport.ts` doesn't depend on the panel code.

**Tech Stack:** React 19, TypeScript strict, Liveblocks 3.23 (`FloatingThread` `autoFocus`, `thread.resolved`), react-error-boundary 4 (`onError`), Vitest.

**Spec:** `docs/plans/00-design.md` (section "Task 10 — Review fixes").

## Global Constraints

- Run commands from `app/`. TypeScript strict, no `any`. Logic in pure functions with unit tests.
- **Never commit.** At each commit step, show the user the exact commands.
- Manual checks run in a throwaway room: `http://localhost:3000/?exampleId=claude-test`.
- After every task: `npx vitest run` passes (64 existing tests plus new ones) and `npx tsc --noEmit` prints nothing.
- Exact values: `PHONE_FIT_PADDING = 12`, `FIT_PADDING = 32` (unchanged), breakpoint 640px (built as `isPhone`, see "Changed while building"), `LOAD_FAILED = "Couldn't load comments."`, title `Image comments`.
- Mouse and trackpad behaviour must not change. Only `pointerType === "touch"` pointers can pinch.

## Review Focus

1. **A pinch that starts with one finger on a pin or on the image:** releasing opens nothing (no thread, no comment box). Task 1, manual check 3.
2. **Lift one finger mid-pinch and keep moving the other:** the image doesn't jump or pan until every finger is up. Task 1, manual check 4.
3. **Pinch while a thread or the phone panel is open:** it stays open, and the pin stays on its spot. Task 1, manual check 5.
4. **Rotate a phone across 640px (portrait ↔ landscape):** the padding switches, the user's zoom is kept, and the pan is clamped with no jump. Task 2, manual check 2.
5. **A resolved thread is reopened (⋯ → Re-open) by another user:** the pin goes back to full strength live, in both windows. Task 5, manual check 3.

---

### Task 1: Pinch-to-zoom on touch screens

**Files:**
- Modify: `app/src/lib/gesture.ts`, `app/src/lib/gesture.test.ts`
- Rename and modify: `app/src/hooks/usePanDrag.ts` → `app/src/hooks/useCanvasGestures.ts` (`git mv`)
- Modify: `app/src/components/CanvasViewport.tsx`, `CLAUDE.md`, `docs/plans/00-design.md` (lines 25 and 118 say pinch is out of scope)

**Interfaces:**
- Consumes: `zoomAt(factor: number, point: Point)` and `panBy(dx, dy)` from `useViewport` (unchanged).
- Produces:
  ```ts
  // lib/gesture.ts
  export type PinchStep = { factor: number; center: Point; dx: number; dy: number };
  export function pinchStep(before: [Point, Point], after: [Point, Point]): PinchStep;
  // hooks/useCanvasGestures.ts (same return shape as usePanDrag today)
  export function useCanvasGestures(
    onPan: (dx: number, dy: number) => void,
    onTap: (point: Point) => void,
    onPinch: (factor: number, point: Point) => void // point in canvas coordinates
  ): { isDragging: boolean; handlers: { onPointerDown; onPointerMove; onPointerUp; onPointerCancel; onDragStart } };
  ```

- [x] **Step 1: Write the failing tests** in `gesture.test.ts`, `describe("pinchStep")`:

```ts
const a = { x: 100, y: 100 }, b = { x: 200, y: 100 };

it("spreading the fingers to twice the distance zooms 2× around their midpoint", () => {
  expect(pinchStep([a, b], [{ x: 50, y: 100 }, { x: 250, y: 100 }]))
    .toEqual({ factor: 2, center: { x: 150, y: 100 }, dx: 0, dy: 0 });
});
it("pinching to half the distance zooms out 2×", () => {
  expect(pinchStep([a, b], [{ x: 125, y: 100 }, { x: 175, y: 100 }]).factor).toBe(0.5);
});
it("moving both fingers together pans by the midpoint's movement, no zoom", () => {
  expect(pinchStep([a, b], [{ x: 130, y: 110 }, { x: 230, y: 110 }]))
    .toEqual({ factor: 1, center: { x: 180, y: 110 }, dx: 30, dy: 10 });
});
it("fingers starting on the same point don't zoom (no Infinity)", () => {
  expect(pinchStep([a, a], [{ x: 90, y: 100 }, { x: 110, y: 100 }]).factor).toBe(1);
});
```

- [x] **Step 2: Run** `npx vitest run src/lib/gesture.test.ts`. Expected: FAIL, `pinchStep` is not exported.

- [x] **Step 3: Implement `pinchStep`** in `lib/gesture.ts`. `factor` = distance after ÷ distance before (1 if the distance before is 0). `center` = midpoint after. `dx, dy` = midpoint after − midpoint before.

- [x] **Step 4: Run** `npx vitest run src/lib/gesture.test.ts`. Expected: PASS.

- [x] **Step 5: Rename the hook and add pinch.** Run `git mv src/hooks/usePanDrag.ts src/hooks/useCanvasGestures.ts`. Keep all the existing tap and pan code. Add:
  - `touches = useRef(new Map<number, Point>())`: the touch pointers that are down (client coordinates), added in `onPointerDown` when `e.pointerType === "touch"` and the press passes the existing `INTERACTIVE`/`PIN` filter. Mouse and pen never enter it.
  - `pinching = useRef(false)`: becomes true when a second touch goes down. At that moment, cancel the single-finger press (`pointer.current = null`, `setIsDragging(false)`) so its release is never a tap. It stays true until **every** touch is up. Until then the single-finger logic ignores events, so a leftover finger can't pan (Review Focus 2).
  - In `onPointerMove`, for a tracked touch while pinching: take the first two touches before and after updating this pointer, call `pinchStep`, then `onPan(dx, dy)` and `onPinch(factor, center − canvas top-left)`, using `e.currentTarget.getBoundingClientRect()` as `onPointerUp` already does.
  - In `onPointerUp` / `onPointerCancel`: delete the pointer from `touches`, and set `pinching` to false once `touches` is empty.
  - Update the doc comment: the hook decides tap, pan or pinch.

- [x] **Step 6: Wire it up** in `CanvasViewport.tsx`: `useCanvasGestures(panBy, onTap, zoomAt)`. Update the component's doc comment ("a pinch zooms").

- [x] **Step 7: Update the docs.**
  - `CLAUDE.md`: change "Taps vs drags decided in `usePanDrag`" to "Taps, drags and pinches decided in `useCanvasGestures`", and add the line: "**Pinch-to-zoom on touch screens** (two fingers zoom around their midpoint and pan); no double-tap zoom, because it would delay every tap."
  - `docs/plans/00-design.md` lines 25 and 118: mark pinch on touch screens as added in Task 8.

- [x] **Step 8: Verify.** `npx vitest run` and `npx tsc --noEmit` are clean. Then, on a phone viewport (Playwright `devices['iPhone 13']`, two-finger pinch sent with CDP `Input.dispatchTouchEvent`, as in `.context/pw/pinch.js`) or a real phone:
  1. Spread two fingers → the zoom label goes above 100%, and the spot between the fingers stays under them.
  2. Move two fingers together → the image pans.
  3. Pinch with one finger starting on a pin, and once starting on the image → after releasing, no thread or comment box is open.
  4. Mid-pinch, lift one finger and move the other → the image doesn't move.
  5. Open a thread (panel on phone, popup on tablet) and pinch → it stays open and the pin stays on its spot.
  6. Desktop: mouse drag, click-to-comment and wheel zoom behave exactly as before.

- [x] **Step 9: Commit** (show the user):
```bash
git add app/src/lib/gesture.ts app/src/lib/gesture.test.ts app/src/hooks/useCanvasGestures.ts app/src/components/CanvasViewport.tsx CLAUDE.md docs/plans/00-design.md docs/plans/10-review-fixes.md
git commit -m "feat: pinch to zoom on touch screens"
```
(`git mv` already staged the deletion of `usePanDrag.ts`.)

---

### Task 2: Smaller fit padding on phones

**Files:**
- Modify: `app/src/lib/viewport.ts`, `app/src/lib/viewport.test.ts`, `app/src/lib/viewReducer.test.ts:23-33`, `CLAUDE.md`

**Interfaces:**
- Consumes: `usesPanel(width: number): boolean` from `lib/panel.ts` (the same 640px rule as the phone panel). The import is a runtime value import from `panel.ts`; `panel.ts → placement.ts → viewport.ts` imports types only, so there's no runtime cycle.
- Produces:
  ```ts
  export const PHONE_FIT_PADDING = 12;
  export function getFitPadding(container: Size): number;
  // getFitScale(container, image, padding = getFitPadding(container))
  // getImageRect(container, image, view = DEFAULT_VIEW, padding = getFitPadding(container))
  ```

- [x] **Step 1: Write the failing tests** in `viewport.test.ts`:

```ts
describe("getFitPadding", () => {
  it("uses 12px on phones (narrower than 640px)", () => {
    expect(getFitPadding({ width: 390, height: 844 })).toBe(12);
    expect(getFitPadding({ width: 639, height: 800 })).toBe(12);
  });
  it("uses 32px from 640px up", () => {
    expect(getFitPadding({ width: 640, height: 800 })).toBe(32);
    expect(getFitPadding({ width: 1440, height: 900 })).toBe(32);
  });
});

it("getImageRect uses the phone padding by default on a phone", () => {
  // 390×844 phone, 3200×2400 image: 366px wide (390 − 2 × 12), at x = 12.
  const rect = getImageRect({ width: 390, height: 844 }, { width: 3200, height: 2400 });
  expect(rect.x).toBeCloseTo(12);
  expect(rect.width).toBeCloseTo(366);
});
```

- [x] **Step 2: Run** `npx vitest run src/lib/viewport.test.ts`. Expected: FAIL, `getFitPadding` is not exported.

- [x] **Step 3: Implement** `PHONE_FIT_PADDING` and `getFitPadding` (`usesPanel(container.width) ? PHONE_FIT_PADDING : FIT_PADDING`). Make it the default `padding` of `getFitScale` and `getImageRect`, and update their doc comments. `clampPan` and the reducer pick it up through `getImageRect`'s default.

- [x] **Step 4: Update the one test this changes.** In `viewReducer.test.ts`, "clamp pulls the image back when the window shrinks" uses a 564px window, which is now phone-sized. New comment: `// Smaller window 564×464 (phone padding 12) → drawn 540×432 at x=12 → panX limit 472.` New expected value: `.toBe(472)`.

- [x] **Step 5: Run** `npx vitest run`. Expected: all pass. Then `npx tsc --noEmit` is clean.

- [x] **Step 6: Verify manually.**
  1. 390×844 viewport → the image is 366px wide with 12px side margins (it was 326px).
  2. Zoom to 150% in portrait, then switch to 844×390 (landscape) → padding 32, zoom label still 150%, image within the pan limits.

- [x] **Step 7: Update `CLAUDE.md`:** add "**Phones (< 640px) fit the image with 12px padding** (32px elsewhere), so the image is as big as possible on a narrow screen."

- [x] **Step 8: Commit:**
```bash
git add app/src/lib/viewport.ts app/src/lib/viewport.test.ts app/src/lib/viewReducer.test.ts CLAUDE.md
git commit -m "feat: smaller fit padding on phones so the image is bigger"
```

---

### Task 3: Frame the image

**Files:**
- Modify: `app/src/styles/globals.css` (`.image-canvas img` rule, and the dark-mode block)

- [x] **Step 1: Add the frame** to `.image-canvas img`, with a comment saying why (a light image on a light background has no visible edge, and a click only comments *on* the image):
```css
box-shadow:
  0 0 0 1px rgb(0 0 0 / 8%),
  0 2px 8px rgb(0 0 0 / 6%),
  0 12px 32px rgb(0 0 0 / 8%);
```
In the `prefers-color-scheme: dark` block: `.image-canvas img { box-shadow: 0 0 0 1px rgb(255 255 255 / 10%), 0 12px 32px rgb(0 0 0 / 50%); }`. No border-radius: pins can sit right on the corner.

- [x] **Step 2: Verify** with screenshots at 1440×900 and 390×844, in light and dark mode (Playwright `colorScheme`). The image edge is clearly visible, and nothing shows while the image is loading (it's `visibility: hidden`).

- [x] **Step 3: Commit:**
```bash
git add app/src/styles/globals.css
git commit -m "style: frame the image so its edges are visible"
```

---

### Task 4: Focus the reply box when a thread opens

**Files:**
- Modify: `app/src/components/Pin.tsx`

- [x] **Step 1: Add `autoFocus`** to `FloatingThread` in `Pin.tsx`, with the comment "Focus the reply box on open, so you can type straight away (as in Figma)." Liveblocks documents it as "Whether to focus the composer on mount", and the popup content mounts each time it opens. `CommentPanel` (phones) stays without it (Decision 4).

- [x] **Step 2: Verify.** At 1440×900, click a pin, type `hello` straight away and press Enter → the reply appears in the thread. If it doesn't (Radix's own focus on open wins over `autoFocus`), focus it in a `useEffect` in `Pin` when `open` becomes true: `document.querySelector<HTMLElement>(".lb-floating-thread .lb-thread-composer [contenteditable='true']")?.focus()`. Then check again. Also check that Esc still closes the thread.

- [x] **Step 3: Commit:**
```bash
git add app/src/components/Pin.tsx
git commit -m "fix: focus the reply box when a thread opens"
```

---

### Task 5: Faded pins for resolved threads

**Files:**
- Modify: `app/src/components/Pin.tsx`, `app/src/components/PhonePin.tsx`, `app/src/components/CommentsCanvas.tsx` (phone branch), `app/src/styles/globals.css`, `CLAUDE.md`

**Interfaces:**
- Produces: `PhonePin` gets the prop `resolved?: boolean`. Both pins render `data-resolved={resolved || undefined}` on `CommentPin`.

- [x] **Step 1: Mark resolved pins.** `Pin`: `data-resolved={thread.resolved || undefined}`. `PhonePin`: the new `resolved` prop, passed as `resolved={thread.resolved}` from the phone branch of `CommentsCanvas` (the new-comment marker pin gets none).

- [x] **Step 2: Style them** in `globals.css`. Liveblocks' pin already transitions `opacity`, and its `::after` is taken (inset shadow), so the ✓ uses `::before`:
```css
/* Resolved threads: the pin stays (there's no comment list to find it
   otherwise), faded with a ✓; full strength on hover or while open. */
.comment-pin[data-resolved] { opacity: 0.5; }
.comment-pin[data-resolved]:hover,
.comment-pin[data-resolved][data-state="open"] { opacity: 1; }
.comment-pin[data-resolved]::before {
  content: "✓";
  position: absolute; right: -4px; bottom: -4px; z-index: 2;
  width: 14px; height: 14px; border-radius: 50%;
  background: #16a34a; color: #fff;
  font-size: 9px; line-height: 14px; text-align: center;
}
```
(`data-state="open"` is set on the pin by Liveblocks' popup trigger. Checked: `closed`/`open`.)

- [x] **Step 3: Verify** with two windows in the same room:
  1. Resolve a thread (✓ in its header) in window A → the pin fades with a ✓ in **both** windows, without a reload.
  2. Hover it → full strength. Open it → full strength while open.
  3. In window B, ⋯ → Re-open (or ✓ again) → full strength again in both windows.
  4. Phone viewport → resolved pins are faded with a ✓, and tapping still opens the panel.

- [x] **Step 4: Update `CLAUDE.md`:** add "**Resolved threads keep their pin, faded with a ✓** (no comment list to find them otherwise)."

- [x] **Step 5: Commit:**
```bash
git add app/src/components/Pin.tsx app/src/components/PhonePin.tsx app/src/components/CommentsCanvas.tsx app/src/styles/globals.css CLAUDE.md
git commit -m "feat: fade resolved comment pins and mark them with a check"
```

---

### Task 6: Comments crash → the connection banner, with Retry

**Files:**
- Modify: `app/src/lib/connection.ts`, `app/src/lib/connection.test.ts`, `app/src/components/ConnectionBanner.tsx`, `app/src/app/page.tsx`, `app/src/styles/globals.css` (delete the `.error` rules, including the one in the dark-mode block), `CLAUDE.md`

**Interfaces:**
- Produces:
  ```ts
  // lib/connection.ts
  export const LOAD_FAILED = "Couldn't load comments.";
  export type ConnectionState = { crashed: boolean; lost: boolean; failed: boolean; slow: boolean; stuck: boolean };
  // ConnectionBanner
  export function ConnectionBanner({ crashed }: { crashed: boolean }): JSX.Element | null;
  ```

- [x] **Step 1: Write the failing tests** in `connection.test.ts` (add `crashed: false` to the test file's base state):

```ts
it("offers retry when the comments crashed", () => {
  expect(connectionMessage({ ...ok, crashed: true }))
    .toEqual({ text: LOAD_FAILED, canRetry: true });
});
it("a crash wins over every connection problem", () => {
  expect(connectionMessage({ crashed: true, lost: true, failed: true, slow: true, stuck: true })?.text)
    .toBe(LOAD_FAILED);
});
```

- [x] **Step 2: Run** `npx vitest run src/lib/connection.test.ts`. Expected: FAIL.

- [x] **Step 3: Implement.** Add `crashed` to `ConnectionState` and its doc comment. `connectionMessage` checks it first. The priority comment becomes: crashed > failed > lost > connecting.

- [x] **Step 4: Run** `npx vitest run src/lib/connection.test.ts`. Expected: PASS.

- [x] **Step 5: Wire it up.**
  - `ConnectionBanner`: takes `{ crashed }`. Its own state becomes `useState<Omit<ConnectionState, "crashed">>`, and it calls `connectionMessage({ ...state, crashed })`.
  - `page.tsx`: `const [commentsCrashed, setCommentsCrashed] = useState(false)`, `<ConnectionBanner crashed={commentsCrashed} />`, and `<ErrorBoundary fallback={null} onError={() => setCommentsCrashed(true)}>`. Comment: the image keeps working, and the banner says what failed and offers Retry.
  - Delete the now-unused `.error` CSS.

- [x] **Step 6: Verify.** Temporarily add `throw new Error("test")` at the top of `CommentsCanvas`, then load the throwaway room. The banner shows "Couldn't load comments." with Retry, the image still pans and zooms, and after 15s there's still only one banner. Remove the throw, and run `npx vitest run` and `npx tsc --noEmit`.

- [x] **Step 7: Update `CLAUDE.md`'s "Errors" line:** add "a crash in the comments layer shows in the same banner (`Couldn't load comments.` + Retry)".

- [x] **Step 8: Commit:**
```bash
git add app/src/lib/connection.ts app/src/lib/connection.test.ts app/src/components/ConnectionBanner.tsx app/src/app/page.tsx app/src/styles/globals.css CLAUDE.md
git commit -m "fix: show a comments crash in the connection banner with Retry"
```

---

### Task 7: Tab title

**Files:**
- Modify: `app/src/app/layout.tsx:12`

- [x] **Step 1:** `<title>Liveblocks</title>` → `<title>Image comments</title>`.
- [x] **Step 2: Verify:** the browser tab reads "Image comments".
- [x] **Step 3: Commit:**
```bash
git add app/src/app/layout.tsx
git commit -m "chore: set the tab title"
```

---

### Task 8: Pan only from the image

**Files:**
- Modify: `app/src/lib/anchor.ts`, `app/src/lib/anchor.test.ts`
- Modify: `app/src/hooks/useCanvasGestures.ts`, `app/src/components/CanvasViewport.tsx`
- Modify: `app/src/styles/globals.css`

**Interfaces:**
- `isOnImage(point: Point, rect: Rect | null): boolean` (`lib/anchor.ts`)
- `useCanvasGestures(onPan, onTap, onPinchStart, onPinch, canPanFrom)`, where `canPanFrom: (point: Point) => boolean` gets the point in canvas coordinates

- [x] **Step 1: Write the failing tests** in `anchor.test.ts`, `describe("isOnImage")`: a point on the image and on its edges → true; just left of it / just below it → false; no image drawn yet (`rect` null) → false.

- [x] **Step 2: Run** `npx vitest run src/lib/anchor.test.ts`. Expected: FAIL, `isOnImage` is not exported.

- [x] **Step 3: Implement `isOnImage`**: `rect !== null && screenToImage(point, rect) !== null` (reuses the "inside the image?" check that clicks already use).

- [x] **Step 4: Run** `npx vitest run src/lib/anchor.test.ts`. Expected: PASS.

- [x] **Step 5: Only start a pan from the image.** In `useCanvasGestures`, the tracked press gets `canPan` (pressed on a pin, or `canPanFrom(point)`). When a press moves past the tap threshold and `canPan` is false, the press is forgotten (`pointer.current = null`): no pan, and its release isn't a tap. A click on the background (no movement) still closes what is open. Pinch is unchanged (anywhere).

- [x] **Step 6: Wire it up** in `CanvasViewport.tsx`: `canPanFrom = (p) => isOnImage(p, rect)`. Wheel zoom is unchanged (anywhere). Update the doc comment ("drags on the image pan it").

- [x] **Step 7: Cursor.** Remove `cursor: grab` from `.canvas-viewport`, so the background shows the normal arrow. The comment cursor over the image and the closed hand while dragging stay. Update the CSS comments.

- [x] **Step 8: Verify** at 1440×900 and on a phone viewport:
  - a drag on the background → the image doesn't move; nothing opens or closes
  - a drag on the image or on a pin → pans, as before
  - a click on the background with a thread open → the thread closes
  - a pinch starting on the background → zooms; the wheel over the background → zooms
  - cursor: arrow on the background, comment cursor on the image, closed hand while dragging
  - `npx vitest run` and `npx tsc --noEmit` are clean

- [x] **Step 9: Update `CLAUDE.md`:** line 23 → "a drag on the image (or a pin) pans, and a drag on the background does nothing"; line 24 → "the normal arrow around it (nothing happens there)". Update `00-design.md`: remove Task 2's "drag anywhere on the canvas" line; in Task 10 add a line each to Why, What the user sees, Approaches, How, and the task order.

- [ ] **Step 10: Commit:** folded into Task 1's commit, because both change the new `useCanvasGestures.ts`.
