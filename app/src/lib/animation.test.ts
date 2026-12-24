import { describe, expect, it } from "vitest";
import { easeOutCubic, viewBetween } from "./animation";

describe("easeOutCubic", () => {
  it("starts at 0, ends at 1, fast at first", () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(0.5)).toBe(0.875);
  });
});

describe("viewBetween", () => {
  it("is the start at 0, the end at 1, halfway at 0.5", () => {
    const from = { zoom: 1, panX: 0, panY: 0 };
    const to = { zoom: 2, panX: 100, panY: -50 };
    expect(viewBetween(from, to, 0)).toEqual(from);
    expect(viewBetween(from, to, 1)).toEqual(to);
    expect(viewBetween(from, to, 0.5)).toEqual({ zoom: 1.5, panX: 50, panY: -25 });
  });

  it("keeps the centre still all the way through a zoom around the centre", () => {
    // zoomAt ×2 around the centre doubles the pan, so pan ÷ zoom stays the same.
    const from = { zoom: 1, panX: 40, panY: -20 };
    const to = { zoom: 2, panX: 80, panY: -40 };
    const mid = viewBetween(from, to, 0.3);
    expect(mid.panX / mid.zoom).toBeCloseTo(40);
    expect(mid.panY / mid.zoom).toBeCloseTo(-20);
  });
});
