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
});
