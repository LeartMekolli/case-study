# Task 1 — Image on the Canvas: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show one fixed image fitted and centred on the canvas, on desktop and phone, with a clear error + Retry when it fails to load — built as the base that pan/zoom and pins plug into later.

**Architecture:** A pure function `getImageRect(container, image, view)` computes where the image sits on screen: a *fit scale* (image fitted inside the container with padding) multiplied by the user's zoom, centred, then offset by the user's pan. In this task the view is always the default (`zoom 1, pan 0,0`); tasks 2–3 only change the view, and task 4 uses the same rect to place pins. Two small hooks supply the inputs: `useElementSize` (container size, live on resize) and `useImage` (load status + natural size + retry). `ImageCanvas` renders it, **outside** Liveblocks' loading/error wrapper, so a connection problem never hides the image.

> **Changed while building:**
> - The image lives in `app/src/assets/canvas-image.png` and is imported (`CANVAS_IMAGE` in `config.ts`, with `src` and `size`), not loaded from `app/public/` by URL. Next.js reads its width and height at build time, so the layout doesn't wait for the download.
> - So `useImage` doesn't preload the image or read its natural size. It tracks the `<img>` element's own `onLoad` / `onError` and returns `{ status, url, onLoad, onError, retry }` (`ImageState` is its return type). Retry still adds `?retry=n` to the URL.

**Tech Stack:** Next.js 16, React 19, TypeScript (strict), Vitest (new, unit tests for pure logic).

**Spec:** `docs/plans/00-design.md` (section "Task 1 — Image on the canvas").

## Global Constraints

- App lives in `app/`; run commands from `app/` unless stated.
- TypeScript strict, no `any`. Logic in pure functions; components stay thin.
- Never read, print, or commit `.env` / `.env.local`.
- 100% zoom = image fitted to the screen. Window resize recomputes the fit but never resets the user's zoom or pan.
- Image renders independently of Liveblocks; only pins/threads wait for the connection.
- Plain `<img>`, not Next's `<Image>`.
- No pan, zoom, or comment behaviour changes in this task. The starter's comments (`+` button, draggable pins) keep working unchanged on top of the image until task 4.
- Commit only when the user says so; the commit steps below are run after the user's go-ahead.

## Prerequisite (user)

- The user adds their screenshot as `app/public/canvas-image.png` (create `app/public/`). If they use a different filename, only `CANVAS_IMAGE_SRC` in `app/src/config.ts` changes.

## Review Focus

1. **Tiny or zero-size container** (window narrower than the padding, or measured before layout) → no `NaN`/negative sizes; image simply not drawn. Tested in Task 1.
2. **Image missing (404) or corrupt** → error message + Retry, never an endless "Loading image…". Verified in Task 2.
3. **Image loads but reports 0×0 natural size** → treated as an error. Implemented in `useImage`; `getFitScale` returns 0 for it (tested in Task 1).
4. **Retry after a failure** → actually re-requests the file (cache-busting query), and a stale load finishing after retry/unmount is ignored. Verified in Task 2.
5. **Liveblocks fails or is slow** → image still visible. Verified in Task 2.

---

### Task 0: Commit the starting point

**Files:** none changed — commits the scaffold and docs as they are, so later diffs show only our changes.

- [x] **Step 1: Check nothing secret or generated is staged**

Run (repo root): `git add .gitignore CLAUDE.md docs app && git status --short | grep -E '\.env|node_modules|\.next'`
Expected: only `app/.env.example` appears. If `.env`, `.env.local`, `node_modules`, or `.next` appear, unstage and fix `.gitignore` before continuing.

- [x] **Step 2: Commit**

```bash
git commit -m "chore: add Liveblocks canvas comments starter, design doc and CLAUDE.md"
```

---

### Task 1: Image placement maths (`getImageRect`) + Vitest

**Files:**
- Create: `app/src/lib/viewport.ts`
- Test: `app/src/lib/viewport.test.ts`
- Modify: `app/package.json` (add `vitest` dev dependency and `"test": "vitest run"` script)

**Interfaces:**
- Produces (used by Task 2 now; by pan/zoom in tasks 2–3 and pins in task 4 later):
  ```ts
  export type Size = { width: number; height: number };
  export type View = { zoom: number; panX: number; panY: number };
  export type Rect = { x: number; y: number; width: number; height: number };
  export const FIT_PADDING = 32; // px of space around the fitted image
  export const DEFAULT_VIEW: View; // { zoom: 1, panX: 0, panY: 0 }
  export function getFitScale(container: Size, image: Size, padding?: number): number;
  export function getImageRect(container: Size, image: Size, view?: View, padding?: number): Rect;
  ```

- [x] **Step 1: Install Vitest and add the script**

Run: `npm install -D vitest` then add `"test": "vitest run"` to `scripts` in `app/package.json`.

- [x] **Step 2: Write the failing tests** in `app/src/lib/viewport.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { DEFAULT_VIEW, getFitScale, getImageRect } from "./viewport";

describe("getFitScale", () => {
  it("fits a wide image by width", () => {
    expect(getFitScale({ width: 1000, height: 800 }, { width: 2000, height: 1000 }, 0)).toBe(0.5);
  });
  it("fits a tall image by height", () => {
    expect(getFitScale({ width: 1000, height: 800 }, { width: 400, height: 800 }, 0)).toBe(1);
  });
  it("leaves padding on every side", () => {
    expect(getFitScale({ width: 1064, height: 564 }, { width: 1000, height: 500 }, 32)).toBe(1);
  });
  it("scales small images up to fill the space", () => {
    expect(getFitScale({ width: 1000, height: 800 }, { width: 100, height: 50 }, 0)).toBe(10);
  });
  it("returns 0 when the container is smaller than the padding", () => {
    expect(getFitScale({ width: 40, height: 40 }, { width: 100, height: 100 }, 32)).toBe(0);
  });
  it("returns 0 for a zero-size image or container", () => {
    expect(getFitScale({ width: 1000, height: 800 }, { width: 0, height: 0 }, 0)).toBe(0);
    expect(getFitScale({ width: 0, height: 0 }, { width: 100, height: 100 }, 0)).toBe(0);
  });
});

describe("getImageRect", () => {
  const container = { width: 1000, height: 800 };
  const image = { width: 2000, height: 1000 };

  it("centres the fitted image with the default view", () => {
    expect(getImageRect(container, image, DEFAULT_VIEW, 0)).toEqual({ x: 0, y: 150, width: 1000, height: 500 });
  });
  it("applies zoom on top of the fit and keeps it centred", () => {
    expect(getImageRect(container, image, { zoom: 2, panX: 0, panY: 0 }, 0)).toEqual({ x: -500, y: -100, width: 2000, height: 1000 });
  });
  it("offsets by the pan", () => {
    expect(getImageRect(container, image, { zoom: 2, panX: 10, panY: -20 }, 0)).toEqual({ x: -490, y: -120, width: 2000, height: 1000 });
  });
  it("keeps the user's zoom when the container resizes (100% = fitted)", () => {
    // half-size window: fit drops to 0.25, zoom 2 still doubles it
    expect(getImageRect({ width: 500, height: 400 }, image, { zoom: 2, panX: 0, panY: 0 }, 0)).toEqual({ x: -250, y: -50, width: 1000, height: 500 });
  });
});
```

- [x] **Step 3: Run tests to verify they fail**

Run: `npm test`
Expected: FAIL — cannot resolve `./viewport`.

- [x] **Step 4: Implement `app/src/lib/viewport.ts`**

`getFitScale`: available space is `container − 2 × padding` on each axis; return `min(availableW / imageW, availableH / imageH)`, or `0` if any image dimension or available dimension is ≤ 0. `getImageRect`: `scale = getFitScale(...) × view.zoom`; `width/height = image × scale`; `x = (container.width − width) / 2 + view.panX`, `y` likewise. Defaults: `view = DEFAULT_VIEW`, `padding = FIT_PADDING`. Short comment above each function explaining the "100% = fitted" rule.

- [x] **Step 5: Run tests to verify they pass**

Run: `npm test` → Expected: all 10 tests PASS.
Run: `npx tsc --noEmit` → Expected: no errors.

- [x] **Step 6: Commit**

```bash
git add app/package.json app/package-lock.json app/src/lib
git commit -m "feat: add image fit/placement maths with Vitest tests"
```

---

### Task 2: `ImageCanvas` — show the image, handle load failure, keep it outside Liveblocks

**Files:**
- Create: `app/src/config.ts`
- Create: `app/src/hooks/useElementSize.ts`
- Create: `app/src/hooks/useImage.ts`
- Create: `app/src/components/ImageCanvas.tsx`
- Modify: `app/src/app/page.tsx` (render `ImageCanvas` outside `RoomProvider`)
- Modify: `app/src/styles/globals.css` (canvas + message styles)

**Interfaces:**
- Consumes: `Size`, `getImageRect`, `DEFAULT_VIEW` from `app/src/lib/viewport.ts` (Task 1).
- Produces:
  ```ts
  // config.ts
  export const CANVAS_IMAGE_SRC = "/canvas-image.png";
  // hooks/useElementSize.ts — live size of an element via ResizeObserver; null until first measured
  export function useElementSize<T extends HTMLElement>(): [React.RefCallback<T>, Size | null];
  // hooks/useImage.ts
  export type ImageState =
    | { status: "loading" }
    | { status: "loaded"; src: string; size: Size }   // src = the URL that actually loaded (may include ?retry=n)
    | { status: "error" };
  export function useImage(src: string): { image: ImageState; retry: () => void };
  // components/ImageCanvas.tsx
  export function ImageCanvas(props: { src: string }): JSX.Element;
  ```

- [x] **Step 1: Create `config.ts` and `useElementSize`**

`useElementSize` uses a ref callback + `ResizeObserver` (read `contentRect` width/height), disconnects on unmount / element change.

- [x] **Step 2: Create `useImage`**

Preloads with `new Image()` inside `useEffect`, attaching `onload`/`onerror` **before** setting `src` (so cached images still fire). On load: if `naturalWidth` or `naturalHeight` is 0 → `error`, else `loaded` with the natural size. A local `cancelled` flag set in the effect cleanup makes a load that finishes after retry/unmount do nothing. `retry()` increments an attempt counter; attempt > 0 requests `${src}?retry=${attempt}` so the browser doesn't reuse the failed response; state goes back to `loading`.

- [x] **Step 3: Create `ImageCanvas`**

Full-size container (`className="image-canvas"`) measured by `useElementSize`. Renders:
- `loading` → centred text `Loading image…`
- `error` → centred block with `role="alert"`: text `Couldn't load the image.` and a `<button>` labelled `Retry` calling `retry`.
- `loaded` and container measured → `<img src={image.src} alt="Image to comment on" draggable={false}>` absolutely positioned at `getImageRect(containerSize, image.size)` (`width`, `height`, `transform: translate(x px, y px)`). Nothing else.

CSS in `globals.css`: `.image-canvas { position: absolute; inset: 0; overflow: hidden; }`, `.image-canvas img { position: absolute; top: 0; left: 0; user-select: none; }`, a centred `.image-canvas-message` (with readable button styling matching the white-control look). Make the page itself full-height with `100dvh` so phone browser bars don't cut it off.

- [x] **Step 4: Wire into `page.tsx`**

Wrap the page in a full-screen `position: relative` container. Render `<ImageCanvas src={CANVAS_IMAGE_SRC} />` first, then the existing `RoomProvider` → `ErrorBoundary` → `ClientSideSuspense` → `CommentsCanvas` unchanged, so comments stack on top and only they wait for Liveblocks.

- [x] **Step 5: Type-check and tests**

Run: `npx tsc --noEmit` → no errors. Run: `npm test` → all tests still pass.

- [x] **Step 6: Manual verification** (`npm run dev`, open http://localhost:3000)

1. Image appears fitted and centred with space around it.
2. Resize the window narrow/wide/short → image stays fitted and centred.
3. DevTools device mode, iPhone size (~375×667) portrait and landscape → image fits, no scrollbars.
4. Rename `public/canvas-image.png` temporarily → `Couldn't load the image.` + Retry. Rename it back, click Retry → image appears.
5. Starter comments still work on top (`+` → place → comment).
6. *(User, optional)* Temporarily blank the key in `.env.local` and restart → Liveblocks error text appears but the image is still visible. Restore the key.

- [x] **Step 7: Commit**

```bash
git add app/src
git commit -m "feat: show fitted image on the canvas with load error and retry"
```

