import { describe, expect, it } from "vitest";
import { isPhone } from "./breakpoint";

describe("isPhone", () => {
  it("is a phone below 640px", () => {
    expect(isPhone(639)).toBe(true);
    expect(isPhone(390)).toBe(true);
    expect(isPhone(640)).toBe(false);
  });
});
