import { describe, expect, it } from "vitest";
import {
  choosePlacement,
  EDGE_MARGIN,
  PIN_SIZE,
  POPUP_GAP,
  POPUP_MAX_HEIGHT,
  POPUP_WIDTH,
} from "./placement";

// The image as drawn on a laptop: 1000×700, starting 100px from the
// canvas's left and 50px from its top. Its right edge is at 1100, its
// bottom at 750.
const image = { x: 100, y: 50, width: 1000, height: 700 };

describe("choosePlacement", () => {
  it("opens right and down when there is room inside the image", () => {
    expect(choosePlacement({ x: 500, y: 200 }, image)).toEqual({
      side: "right",
      align: "start",
    });
  });

  it("opens left near the image's right edge", () => {
    expect(choosePlacement({ x: 1000, y: 200 }, image)).toEqual({
      side: "left",
      align: "start",
    });
  });

  it("grows up near the image's bottom", () => {
    expect(choosePlacement({ x: 300, y: 650 }, image)).toEqual({
      side: "right",
      align: "end",
    });
  });

  it("opens left and up in the image's bottom-right corner", () => {
    expect(choosePlacement({ x: 1000, y: 650 }, image)).toEqual({
      side: "left",
      align: "end",
    });
  });

  it("follows the image's edges, not the window's", () => {
    // Zoomed out: a small image in the middle of a big window. Near its
    // right edge the thread opens left, over the image, even though the
    // window has plenty of room on the right.
    const small = { x: 500, y: 200, width: 400, height: 300 };
    expect(choosePlacement({ x: 880, y: 250 }, small).side).toBe("left");

    // Zoomed in: the image runs far past a 1280×800 window. A pin near the
    // window's bottom-right still has room inside the image, so it opens
    // right and down (Liveblocks keeps it on screen).
    const big = { x: -1000, y: -800, width: 4000, height: 3000 };
    expect(choosePlacement({ x: 1200, y: 700 }, big)).toEqual({
      side: "right",
      align: "start",
    });
  });

  it("picks the side with more room when neither fits", () => {
    // An image smaller than a thread: 500×300 at (100, 100).
    const tiny = { x: 100, y: 100, width: 500, height: 300 };
    // 300px on the left vs 168 on the right; 250 below vs 82 above.
    expect(choosePlacement({ x: 400, y: 150 }, tiny)).toEqual({
      side: "left",
      align: "start",
    });
    // 348px on the right vs 120 on the left; 100 below vs 232 above.
    expect(choosePlacement({ x: 220, y: 300 }, tiny)).toEqual({
      side: "right",
      align: "end",
    });
  });

  it("stays right and down exactly on the limit", () => {
    // The popup's right edge lands exactly EDGE_MARGIN inside the image's
    // right edge, and its bottom edge EDGE_MARGIN above the image's bottom.
    const right = image.x + image.width;
    const bottom = image.y + image.height;
    const x = right - EDGE_MARGIN - POPUP_WIDTH - POPUP_GAP - PIN_SIZE; // 702
    const y = bottom - EDGE_MARGIN - POPUP_MAX_HEIGHT; // 340
    expect(choosePlacement({ x, y }, image)).toEqual({
      side: "right",
      align: "start",
    });
    // One pixel further and it no longer fits on the right.
    expect(choosePlacement({ x: x + 1, y }, image).side).toBe("left");
  });
});
