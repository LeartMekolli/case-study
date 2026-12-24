import { describe, expect, it } from "vitest";
import { isUserIndex, userIndexFrom } from "./users";

describe("isUserIndex", () => {
  it("accepts whole numbers from 0 to count − 1", () => {
    expect(isUserIndex(0, 8)).toBe(true);
    expect(isUserIndex(7, 8)).toBe(true);
  });

  it("rejects anything else", () => {
    for (const bad of [8, -1, 1.5, NaN, "3", null, undefined]) {
      expect(isUserIndex(bad, 8)).toBe(false);
    }
  });
});

describe("userIndexFrom", () => {
  it("reads the user from the sign-in request", () => {
    expect(userIndexFrom({ room: "r", userIndex: 3 }, 8)).toBe(3);
  });

  it("is null when it's missing or invalid (the sign-in picks one)", () => {
    expect(userIndexFrom({ room: "r" }, 8)).toBeNull();
    expect(userIndexFrom({ userIndex: 99 }, 8)).toBeNull();
    expect(userIndexFrom(null, 8)).toBeNull();
  });
});
