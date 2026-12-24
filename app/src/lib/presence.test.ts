import { describe, expect, it } from "vitest";
import { CURSOR_COLORS, cursorColor, cursorSpot, isSharedSpot } from "./presence";

// The image as it's drawn on screen: 100px from the left, 50px from the top.
const rect = { x: 100, y: 50, width: 1000, height: 800 };

describe("cursorSpot", () => {
  it("turns a point on the image into its fractions", () => {
    expect(cursorSpot({ x: 600, y: 250 }, rect)).toEqual({ x: 0.5, y: 0.25 });
  });

  it("gives fractions outside 0–1 for a point next to the image", () => {
    expect(cursorSpot({ x: 50, y: 250 }, rect)).toEqual({ x: -0.05, y: 0.25 });
  });

  it("returns null when the image has no size", () => {
    expect(cursorSpot({ x: 0, y: 0 }, { ...rect, width: 0 })).toBeNull();
  });
});

describe("isSharedSpot", () => {
  it("accepts numbers, also outside 0–1, up to 10 image sizes away", () => {
    expect(isSharedSpot({ x: 0.5, y: 0.2 })).toBe(true);
    expect(isSharedSpot({ x: -0.1, y: 1.3 })).toBe(true);
    expect(isSharedSpot({ x: -10, y: 11 })).toBe(true);
  });

  it("rejects anything else", () => {
    for (const bad of [
      null,
      undefined,
      {},
      { x: "1", y: 0 },
      { x: NaN, y: 0 },
      { x: Infinity, y: 0 },
      { x: 1e306, y: 0 }, // absurdly far: broken data
      { x: 0.5, y: -11 },
    ]) {
      expect(isSharedSpot(bad)).toBe(false);
    }
  });
});

describe("cursorColor", () => {
  it("gives a connection the same colour every time, cycling the palette", () => {
    expect(cursorColor(3)).toBe(CURSOR_COLORS[3]);
    expect(cursorColor(3 + CURSOR_COLORS.length)).toBe(CURSOR_COLORS[3]);
    expect(cursorColor(1)).not.toBe(cursorColor(2));
  });
});
