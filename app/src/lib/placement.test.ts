import { describe, expect, it } from "vitest";
import {
  choosePlacement,
  EDGE_MARGIN,
  PIN_SIZE,
  POPUP_GAP,
  POPUP_MAX_HEIGHT,
  POPUP_WIDTH,
} from "./placement";

// A laptop-sized canvas.
const area = { width: 1280, height: 800 };

describe("choosePlacement", () => {
  it("opens right and down when there is room", () => {
    expect(choosePlacement({ x: 640, y: 200 }, area)).toEqual({
      side: "right",
      align: "start",
    });
  });

  it("opens left near the right edge", () => {
    expect(choosePlacement({ x: 1100, y: 200 }, area)).toEqual({
      side: "left",
      align: "start",
    });
  });

  it("grows up near the bottom", () => {
    expect(choosePlacement({ x: 300, y: 700 }, area)).toEqual({
      side: "right",
      align: "end",
    });
  });

  it("opens left and up in the bottom-right corner", () => {
    expect(choosePlacement({ x: 1100, y: 700 }, area)).toEqual({
      side: "left",
      align: "end",
    });
  });

  it("picks the side with more room when neither fits", () => {
    const small = { width: 500, height: 300 };
    // 300px of room on the left vs 168 on the right; 250 below vs 82 above.
    expect(choosePlacement({ x: 300, y: 50 }, small)).toEqual({
      side: "left",
      align: "start",
    });
    // 368px on the right vs 100 on the left; 100 below vs 232 above.
    expect(choosePlacement({ x: 100, y: 200 }, small)).toEqual({
      side: "right",
      align: "end",
    });
  });

  it("stays right and down exactly on the limit", () => {
    // The popup's right edge lands exactly EDGE_MARGIN from the canvas edge,
    // and its bottom edge too.
    const x = area.width - EDGE_MARGIN - POPUP_WIDTH - POPUP_GAP - PIN_SIZE; // 882
    const y = area.height - EDGE_MARGIN - POPUP_MAX_HEIGHT; // 390
    expect(choosePlacement({ x, y }, area)).toEqual({
      side: "right",
      align: "start",
    });
    // One pixel further and it no longer fits on the right.
    expect(choosePlacement({ x: x + 1, y }, area).side).toBe("left");
  });
});
