import { describe, expect, it } from "vitest";
import { imageToScreen } from "./anchor";
import { flyTarget, viewShowing } from "./flyTo";
import { DEFAULT_VIEW, getImageRect } from "./viewport";

// Fitted (padding 32): drawn 1000×800 at (32, 32).
const container = { width: 1064, height: 864 };
const image = { width: 2000, height: 1600 };
const padding = 32;
const centre = { x: 532, y: 432 };

describe("viewShowing", () => {
  it("pans so the spot lands on the target, keeping the zoom", () => {
    expect(viewShowing({ x: 0.75, y: 0.5 }, centre, DEFAULT_VIEW, container, image, padding)).toEqual({
      zoom: 1,
      panX: -250,
      panY: 0,
    });
  });

  it("works when zoomed in", () => {
    const view = { zoom: 2, panX: 0, panY: 0 };
    const shown = viewShowing({ x: 0.75, y: 0.5 }, centre, view, container, image, padding);
    expect(shown).toEqual({ zoom: 2, panX: -500, panY: 0 });
    expect(imageToScreen({ x: 0.75, y: 0.5 }, getImageRect(container, image, shown, padding))).toEqual(centre);
  });

  it("never goes past the pan limits", () => {
    expect(
      viewShowing({ x: 1, y: 0.5 }, { x: -5000, y: 432 }, DEFAULT_VIEW, container, image, padding).panX
    ).toBe(-952);
  });
});

describe("flyTarget", () => {
  it("is the centre; on phones the middle of the space above the panel", () => {
    expect(flyTarget({ width: 390, height: 844 }, false)).toEqual({ x: 195, y: 422 });
    expect(flyTarget({ width: 390, height: 844 }, true)).toEqual({ x: 195, y: 211 });
  });
});
