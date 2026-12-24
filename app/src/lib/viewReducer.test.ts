import { describe, expect, it } from "vitest";
import { PinchStep } from "./gesture";
import { DEFAULT_VIEW, View } from "./viewport";
import { viewReducer } from "./viewReducer";

describe("viewReducer", () => {
  // Fitted (padding 32): drawn 1000×800 → panX limit ±952.
  const container = { width: 1064, height: 864 };
  const image = { width: 2000, height: 1600 };
  const padding = 32;

  it("panBy moves the view by the drag distance", () => {
    expect(
      viewReducer(DEFAULT_VIEW, { type: "panBy", dx: 10, dy: -20, container, image, padding })
    ).toEqual({ zoom: 1, panX: 10, panY: -20 });
  });

  it("panBy never goes past the limit", () => {
    expect(
      viewReducer(DEFAULT_VIEW, { type: "panBy", dx: 5000, dy: 0, container, image, padding })
        .panX
    ).toBe(952);
  });

  it("clamp pulls the image back when the window shrinks", () => {
    // Smaller window 564×464 (phone padding 12) → drawn 540×432 at x=12 → panX limit 472.
    const view = { zoom: 1, panX: 900, panY: 0 };
    expect(
      viewReducer(view, {
        type: "clamp",
        container: { width: 564, height: 464 },
        image,
        padding: 12,
      }).panX
    ).toBe(472);
  });

  // Zoom. Centre of this container: (532, 432).
  const at = (factor: number, x: number, y: number) =>
    ({ type: "zoomAt", factor, point: { x, y }, container, image, padding }) as const;

  it("zooms around the screen centre: pan scales with the zoom", () => {
    expect(
      viewReducer({ zoom: 1, panX: 100, panY: -40 }, at(1.25, 532, 432))
    ).toEqual({ zoom: 1.25, panX: 125, panY: -50 });
  });

  it("zooms around the cursor: the point under it stays still", () => {
    // Cursor 300px right of centre, zoom ×2 → pan moves 300px left.
    expect(viewReducer(DEFAULT_VIEW, at(2, 832, 432))).toEqual({
      zoom: 2,
      panX: -300,
      panY: 0,
    });
  });

  it("doesn't zoom past 400% (and the image doesn't move)", () => {
    expect(
      viewReducer({ zoom: 4, panX: 50, panY: 0 }, at(1.25, 832, 432))
    ).toEqual({ zoom: 4, panX: 50, panY: 0 });
  });

  it("doesn't zoom below 25%", () => {
    expect(
      viewReducer({ zoom: 0.25, panX: 0, panY: 0 }, at(0.8, 532, 432)).zoom
    ).toBe(0.25);
  });

  it("pulls the image back into reach after zooming out near an edge", () => {
    // At the right limit (952); zoom ×0.5 at the right edge → 742 wanted,
    // but at 50% the limit is 702.
    expect(
      viewReducer({ zoom: 1, panX: 952, panY: 0 }, at(0.5, 1064, 432)).panX
    ).toBe(702);
  });

  it("set: replaces the view, within the pan limits", () => {
    const set = (view: View) => ({ type: "set", view, container, image, padding }) as const;
    expect(viewReducer(DEFAULT_VIEW, set({ zoom: 2, panX: 10, panY: 5 }))).toEqual({
      zoom: 2,
      panX: 10,
      panY: 5,
    });
    expect(viewReducer(DEFAULT_VIEW, set({ zoom: 1, panX: 5000, panY: 0 })).panX).toBe(952);
  });

  // Pinch: `step` is measured from the fingers at the pinch's start
  // (pinchStep), and applied to the view at that moment (`start`).
  const pinch = (start: View, step: PinchStep) =>
    ({ type: "pinch", start, step, container, image, padding }) as const;

  it("pinch: spreading 2× around the screen centre doubles the zoom", () => {
    const step = { factor: 2, center: { x: 532, y: 432 }, dx: 0, dy: 0 };
    expect(viewReducer(DEFAULT_VIEW, pinch(DEFAULT_VIEW, step))).toEqual({
      zoom: 2,
      panX: 0,
      panY: 0,
    });
  });

  it("pinch: fingers moving together just pan, even at the 400% limit", () => {
    const start = { zoom: 4, panX: 0, panY: 0 };
    const step = { factor: 1, center: { x: 572, y: 462 }, dx: 40, dy: 30 };
    expect(viewReducer(start, pinch(start, step))).toEqual({
      zoom: 4,
      panX: 40,
      panY: 30,
    });
  });

  it("pinch: ignores earlier moves, so the image can't drift or wobble", () => {
    // Whatever earlier pinch moves did to the view, the result only
    // depends on the view at the start and where the fingers are now.
    const start = { zoom: 4, panX: 0, panY: 0 };
    const step = { factor: 0.96, center: { x: 540, y: 432 }, dx: 8, dy: 0 };
    const afterEarlierMoves = { zoom: 3.84, panX: -25, panY: 0 };
    expect(viewReducer(afterEarlierMoves, pinch(start, step))).toEqual(
      viewReducer(start, pinch(start, step))
    );
  });
});
