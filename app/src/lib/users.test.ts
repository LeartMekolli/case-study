import { describe, expect, it } from "vitest";
import {
  isUserIndex,
  userIndexFrom,
  userIndexFromId,
  userInfo,
  userName,
} from "./users";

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

describe("userIndexFromId", () => {
  it("reads the index from our user ids", () => {
    expect(userIndexFromId("user-0", 8)).toBe(0);
    expect(userIndexFromId("user-7", 8)).toBe(7);
  });

  it("is null for ids that aren't ours", () => {
    for (const bad of [
      "user-8",
      "user-",
      "user-abc",
      "user-1.5",
      "admin-1",
      "",
      "user--1",
    ]) {
      expect(userIndexFromId(bad, 8)).toBeNull();
    }
  });
});

describe("userName", () => {
  it("gives the name for our user ids", () => {
    expect(userName("user-1", ["Ann", "Bo"])).toBe("Bo");
  });

  it("falls back to the id for ids that aren't ours", () => {
    expect(userName("user-2", ["Ann", "Bo"])).toBe("user-2");
  });
});

describe("userInfo", () => {
  it("gives the name and the matching avatar", () => {
    expect(userInfo(1, ["Ann", "Bo"])).toEqual({
      name: "Bo",
      avatar: "https://liveblocks.io/avatars/avatar-1.png",
    });
  });
});
