import { describe, expect, it } from "vitest";
import { revealOffset, usesPanel } from "./panel";

describe("usesPanel", () => {
  it("uses the panel below 640px", () => {
    expect(usesPanel(639)).toBe(true);
    expect(usesPanel(390)).toBe(true);
    expect(usesPanel(640)).toBe(false);
  });
});

// An 800px-tall screen: the panel's top edge is at most halfway, at 400.
describe("revealOffset", () => {
  it("doesn't move the image when the pin is above the panel", () => {
    expect(revealOffset(100, 800)).toBe(0);
  });

  it("moves the image up so the pin clears the panel", () => {
    // Pin bottom at 500 + 32 = 532, plus a 16px margin, minus the panel top.
    expect(revealOffset(500, 800)).toBe(148);
  });

  it("stops exactly at the limit", () => {
    expect(revealOffset(352, 800)).toBe(0); // 352 + 32 + 16 = 400
    expect(revealOffset(353, 800)).toBe(1);
  });
});
