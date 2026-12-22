import { describe, expect, it } from "vitest";
import { getWheelZoomFactor } from "./wheelZoom";

describe("getWheelZoomFactor", () => {
  it("scrolling up zooms in, down zooms out, no scroll does nothing", () => {
    expect(
      getWheelZoomFactor({ deltaY: -100, deltaMode: 0, ctrlKey: false })
    ).toBeGreaterThan(1);
    expect(
      getWheelZoomFactor({ deltaY: 100, deltaMode: 0, ctrlKey: false })
    ).toBeLessThan(1);
    expect(getWheelZoomFactor({ deltaY: 0, deltaMode: 0, ctrlKey: false })).toBe(
      1
    );
  });

  it("treats line-based scrolling like pixels (×16)", () => {
    expect(
      getWheelZoomFactor({ deltaY: -1, deltaMode: 1, ctrlKey: false })
    ).toBeCloseTo(getWheelZoomFactor({ deltaY: -16, deltaMode: 0, ctrlKey: false }));
  });
});
