import { describe, expect, it } from "vitest";
import { ROOM_PREFIX, roomToCreate } from "./rooms";

describe("roomToCreate", () => {
  it("returns the room the sign-in is for", () => {
    const room = `${ROOM_PREFIX}image-comments`;
    expect(roomToCreate({ room })).toBe(room);
  });

  it("ignores rooms this app may not use", () => {
    expect(roomToCreate({ room: "someone-else:room" })).toBeNull();
    expect(roomToCreate({ room: ROOM_PREFIX })).toBeNull(); // no name after the prefix
  });

  it("ignores requests without a usable room", () => {
    expect(roomToCreate({ room: 42 })).toBeNull();
    expect(roomToCreate({})).toBeNull();
    expect(roomToCreate(null)).toBeNull();
    expect(roomToCreate("liveblocks:examples:image-comments")).toBeNull();
  });
});
