import { describe, expect, it } from "vitest";
import { DEFAULT_VIEW } from "./viewport";
import { viewReducer } from "./viewReducer";

describe("viewReducer", () => {
  // Fitted (padding 32): drawn 1000×800 → panX limit ±952.
  const container = { width: 1064, height: 864 };
  const image = { width: 2000, height: 1600 };

  it("panBy moves the view by the drag distance", () => {
    expect(
      viewReducer(DEFAULT_VIEW, { type: "panBy", dx: 10, dy: -20, container, image })
    ).toEqual({ zoom: 1, panX: 10, panY: -20 });
  });

  it("panBy never goes past the limit", () => {
    expect(
      viewReducer(DEFAULT_VIEW, { type: "panBy", dx: 5000, dy: 0, container, image })
        .panX
    ).toBe(952);
  });

  it("clamp pulls the image back when the window shrinks", () => {
    // Smaller window 564×464 → drawn 500×400 at x=32 → panX limit 452.
    const view = { zoom: 1, panX: 900, panY: 0 };
    expect(
      viewReducer(view, {
        type: "clamp",
        container: { width: 564, height: 464 },
        image,
      }).panX
    ).toBe(452);
  });

  // Zoom. Centre of this container: (532, 432).
  const at = (factor: number, x: number, y: number) =>
    ({ type: "zoomAt", factor, point: { x, y }, container, image }) as const;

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

  it("fit resets to 100%, centred", () => {
    expect(
      viewReducer({ zoom: 3, panX: 400, panY: -200 }, { type: "fit" })
    ).toEqual(DEFAULT_VIEW);
  });
});
