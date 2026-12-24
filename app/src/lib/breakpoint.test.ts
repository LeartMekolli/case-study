import { describe, expect, it } from "vitest";
import { isPhone, isWide } from "./breakpoint";

describe("isPhone", () => {
  it("is a phone below 640px", () => {
    expect(isPhone(639)).toBe(true);
    expect(isPhone(390)).toBe(true);
    expect(isPhone(640)).toBe(false);
  });
});

describe("isWide", () => {
  it("is wide from 1024px up", () => {
    expect(isWide(1024)).toBe(true);
    expect(isWide(1023)).toBe(false);
  });
});
