import { describe, expect, it } from "vitest";
import { exceedsTapThreshold, pinchStep } from "./gesture";

describe("exceedsTapThreshold", () => {
  it("treats movement up to 5px as a tap", () => {
    expect(exceedsTapThreshold({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(false); // exactly 5px
  });

  it("treats movement over 5px as a drag", () => {
    expect(exceedsTapThreshold({ x: 0, y: 0 }, { x: 4, y: 4 })).toBe(true); // ≈ 5.66px
  });
});

describe("pinchStep", () => {
  // Two fingers 100px apart, midpoint (150, 100).
  const a = { x: 100, y: 100 };
  const b = { x: 200, y: 100 };

  it("spreading the fingers to twice the distance zooms 2× around their midpoint", () => {
    expect(
      pinchStep(
        [a, b],
        [
          { x: 50, y: 100 },
          { x: 250, y: 100 },
        ]
      )
    ).toEqual({
      factor: 2,
      center: { x: 150, y: 100 },
      dx: 0,
      dy: 0,
    });
  });

  it("pinching to half the distance zooms out 2×", () => {
    expect(
      pinchStep(
        [a, b],
        [
          { x: 125, y: 100 },
          { x: 175, y: 100 },
        ]
      ).factor
    ).toBe(0.5);
  });

  it("moving both fingers together pans by the midpoint's movement, no zoom", () => {
    expect(
      pinchStep(
        [a, b],
        [
          { x: 130, y: 110 },
          { x: 230, y: 110 },
        ]
      )
    ).toEqual({
      factor: 1,
      center: { x: 180, y: 110 },
      dx: 30,
      dy: 10,
    });
  });

  it("fingers starting on the same point don't zoom (no Infinity)", () => {
    expect(
      pinchStep(
        [a, a],
        [
          { x: 90, y: 100 },
          { x: 110, y: 100 },
        ]
      ).factor
    ).toBe(1);
  });
});
