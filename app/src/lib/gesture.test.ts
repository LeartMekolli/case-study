import { describe, expect, it } from "vitest";
import { exceedsTapThreshold } from "./gesture";

describe("exceedsTapThreshold", () => {
  it("treats movement up to 5px as a tap", () => {
    expect(exceedsTapThreshold({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(false); // exactly 5px
  });

  it("treats movement over 5px as a drag", () => {
    expect(exceedsTapThreshold({ x: 0, y: 0 }, { x: 4, y: 4 })).toBe(true); // ≈ 5.66px
  });
});
