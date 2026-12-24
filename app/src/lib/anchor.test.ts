import { describe, expect, it } from "vitest";
import { imageToScreen, isOnImage, isValidSpot, screenToImage } from "./anchor";
import { getImageRect } from "./viewport";

// The image as it's drawn on screen: 100px from the left, 50px from the top.
const rect = { x: 100, y: 50, width: 1000, height: 800 };

describe("imageToScreen", () => {
  it("places a spot on the drawn image", () => {
    expect(imageToScreen({ x: 0.5, y: 0.25 }, rect)).toEqual({ x: 600, y: 250 });
  });

  it("places the corners on the image's corners", () => {
    expect(imageToScreen({ x: 0, y: 0 }, rect)).toEqual({ x: 100, y: 50 });
    expect(imageToScreen({ x: 1, y: 1 }, rect)).toEqual({ x: 1100, y: 850 });
  });

  it("follows the image when it is panned", () => {
    const panned = { ...rect, x: rect.x + 30, y: rect.y - 20 };
    expect(imageToScreen({ x: 0.5, y: 0.25 }, panned)).toEqual({ x: 630, y: 230 });
  });
});

describe("screenToImage", () => {
  it("turns a click into a spot on the image", () => {
    expect(screenToImage({ x: 600, y: 250 }, rect)).toEqual({ x: 0.5, y: 0.25 });
  });

  it("accepts clicks exactly on the edges", () => {
    expect(screenToImage({ x: 100, y: 50 }, rect)).toEqual({ x: 0, y: 0 });
    expect(screenToImage({ x: 1100, y: 850 }, rect)).toEqual({ x: 1, y: 1 });
  });

  it("ignores clicks outside the image", () => {
    expect(screenToImage({ x: 99, y: 250 }, rect)).toBeNull();
    expect(screenToImage({ x: 600, y: 851 }, rect)).toBeNull();
  });

  it("ignores clicks when the image has no size", () => {
    expect(
      screenToImage({ x: 100, y: 50 }, { x: 100, y: 50, width: 0, height: 0 })
    ).toBeNull();
  });
});

describe("isOnImage", () => {
  it("is true for a point on the image, including its edges", () => {
    expect(isOnImage({ x: 600, y: 250 }, rect)).toBe(true);
    expect(isOnImage({ x: 100, y: 50 }, rect)).toBe(true);
    expect(isOnImage({ x: 1100, y: 850 }, rect)).toBe(true);
  });

  it("is false for a point on the background around the image", () => {
    expect(isOnImage({ x: 99, y: 250 }, rect)).toBe(false); // just left of it
    expect(isOnImage({ x: 600, y: 851 }, rect)).toBe(false); // just below it
  });

  it("is false when the image isn't drawn yet", () => {
    expect(isOnImage({ x: 600, y: 250 }, null)).toBe(false);
  });
});

describe("anchoring", () => {
  it("draws a clicked spot back exactly where it was clicked, at any zoom and pan", () => {
    const zoomedAndPanned = getImageRect(
      { width: 1064, height: 864 },
      { width: 2000, height: 1600 },
      { zoom: 2.5, panX: -120, panY: 40 },
      32
    );
    const spot = screenToImage({ x: 400, y: 300 }, zoomedAndPanned);
    expect(spot).not.toBeNull();

    const back = imageToScreen(spot!, zoomedAndPanned);
    expect(back.x).toBeCloseTo(400);
    expect(back.y).toBeCloseTo(300);
  });
});

describe("isValidSpot", () => {
  it("accepts only spots inside the image", () => {
    expect(isValidSpot({ x: 0.5, y: 0.2 })).toBe(true);
    expect(isValidSpot({ x: 0, y: 1 })).toBe(true);

    expect(isValidSpot({ x: 1.2, y: 0.5 })).toBe(false); // outside the image
    expect(isValidSpot({ x: NaN, y: 0 })).toBe(false);
    expect(isValidSpot({ x: "0.5", y: 0.5 })).toBe(false); // not a number
    expect(isValidSpot({ y: 0.5 })).toBe(false); // x missing
    expect(isValidSpot(null)).toBe(false);
    expect(isValidSpot({})).toBe(false);
  });
});
