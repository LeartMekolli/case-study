import { describe, expect, it } from "vitest";
import { DEFAULT_VIEW, getFitScale, getImageRect } from "./viewport";

describe("getFitScale", () => {
  it("fits a wide image by width", () => {
    expect(
      getFitScale({ width: 1000, height: 800 }, { width: 2000, height: 1000 }, 0)
    ).toBe(0.5);
  });

  it("fits a tall image by height", () => {
    expect(
      getFitScale({ width: 1000, height: 800 }, { width: 400, height: 800 }, 0)
    ).toBe(1);
  });

  it("leaves padding on every side", () => {
    expect(
      getFitScale({ width: 1064, height: 564 }, { width: 1000, height: 500 }, 32)
    ).toBe(1);
  });

  it("scales small images up to fill the space", () => {
    expect(
      getFitScale({ width: 1000, height: 800 }, { width: 100, height: 50 }, 0)
    ).toBe(10);
  });

  it("returns 0 when the container is smaller than the padding", () => {
    expect(
      getFitScale({ width: 40, height: 40 }, { width: 100, height: 100 }, 32)
    ).toBe(0);
  });

  it("returns 0 for a zero-size image or container", () => {
    expect(
      getFitScale({ width: 1000, height: 800 }, { width: 0, height: 0 }, 0)
    ).toBe(0);
    expect(
      getFitScale({ width: 0, height: 0 }, { width: 100, height: 100 }, 0)
    ).toBe(0);
  });
});

describe("getImageRect", () => {
  const container = { width: 1000, height: 800 };
  const image = { width: 2000, height: 1000 };

  it("centres the fitted image with the default view", () => {
    expect(getImageRect(container, image, DEFAULT_VIEW, 0)).toEqual({
      x: 0,
      y: 150,
      width: 1000,
      height: 500,
    });
  });

  it("applies zoom on top of the fit and keeps it centred", () => {
    expect(
      getImageRect(container, image, { zoom: 2, panX: 0, panY: 0 }, 0)
    ).toEqual({ x: -500, y: -100, width: 2000, height: 1000 });
  });

  it("offsets by the pan", () => {
    expect(
      getImageRect(container, image, { zoom: 2, panX: 10, panY: -20 }, 0)
    ).toEqual({ x: -490, y: -120, width: 2000, height: 1000 });
  });

  it("keeps the user's zoom when the container resizes (100% = fitted)", () => {
    // Half-size window: the fit drops to 0.25, and zoom 2 still doubles it.
    expect(
      getImageRect(
        { width: 500, height: 400 },
        image,
        { zoom: 2, panX: 0, panY: 0 },
        0
      )
    ).toEqual({ x: -250, y: -50, width: 1000, height: 500 });
  });
});
