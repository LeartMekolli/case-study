import { describe, expect, it } from "vitest";
import {
  clampPan,
  DEFAULT_VIEW,
  getFitPadding,
  getFitScale,
  getImageRect,
} from "./viewport";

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

describe("getFitPadding", () => {
  it("uses 12px on phones (narrower than 640px)", () => {
    expect(getFitPadding({ width: 390, height: 844 })).toBe(12);
    expect(getFitPadding({ width: 639, height: 800 })).toBe(12);
  });

  it("uses 32px from 640px up", () => {
    expect(getFitPadding({ width: 640, height: 800 })).toBe(32);
    expect(getFitPadding({ width: 1440, height: 900 })).toBe(32);
  });
});

describe("getImageRect", () => {
  const container = { width: 1000, height: 800 };
  const image = { width: 2000, height: 1000 };

  it("uses the phone padding by default on a phone", () => {
    // 390×844 phone, 3200×2400 image: 366px wide (390 − 2 × 12), at x = 12.
    const rect = getImageRect(
      { width: 390, height: 844 },
      { width: 3200, height: 2400 }
    );
    expect(rect.x).toBeCloseTo(12);
    expect(rect.width).toBeCloseTo(366);
  });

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

describe("clampPan", () => {
  // Fitted (padding 32): drawn 1000×800 at x=32, y=32.
  // So with zoom 1: panX must stay within ±952, panY within ±752.
  const container = { width: 1064, height: 864 };
  const image = { width: 2000, height: 1600 };

  it("leaves a pan inside the limits unchanged", () => {
    expect(
      clampPan({ zoom: 1, panX: 100, panY: -50 }, container, image)
    ).toEqual({ zoom: 1, panX: 100, panY: -50 });
  });

  it("stops the image 80px before leaving on the right/bottom", () => {
    expect(
      clampPan({ zoom: 1, panX: 5000, panY: 5000 }, container, image)
    ).toEqual({ zoom: 1, panX: 952, panY: 752 });
  });

  it("stops the image 80px before leaving on the left/top", () => {
    expect(
      clampPan({ zoom: 1, panX: -5000, panY: -5000 }, container, image)
    ).toEqual({ zoom: 1, panX: -952, panY: -752 });
  });

  it("accounts for zoom (bigger image, wider limits)", () => {
    // zoom 2 → drawn 2000×1600
    expect(
      clampPan({ zoom: 2, panX: 5000, panY: 0 }, container, image).panX
    ).toBe(1452);
  });

  it("keeps a tiny image fully visible instead of 80px", () => {
    // zoom 0.05 → drawn 50×40, smaller than 80px
    expect(
      clampPan({ zoom: 0.05, panX: 5000, panY: 5000 }, container, image)
    ).toEqual({ zoom: 0.05, panX: 507, panY: 412 });
  });
});
