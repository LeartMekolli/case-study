import { describe, expect, it } from "vitest";
import { dropDeletedThread, nextSelection } from "./selection";

const rect = { x: 100, y: 50, width: 1000, height: 800 };
const onImage = { x: 600, y: 250 };

describe("nextSelection (what a tap does)", () => {
  it("opens the comment box where the image was tapped, if nothing is open", () => {
    expect(nextSelection(null, onImage, rect)).toEqual({
      kind: "new",
      spot: { x: 0.5, y: 0.25 },
    });
  });

  it("does nothing when the tap is outside the image", () => {
    expect(nextSelection(null, { x: 10, y: 10 }, rect)).toBeNull();
  });

  it("only closes what is open (a thread or the comment box)", () => {
    expect(nextSelection({ kind: "thread", id: "th_1" }, onImage, rect)).toBeNull();
    expect(
      nextSelection({ kind: "new", spot: { x: 0.1, y: 0.1 } }, onImage, rect)
    ).toBeNull();
  });

  it("does nothing before the image has loaded", () => {
    expect(nextSelection(null, onImage, null)).toBeNull();
  });
});

describe("dropDeletedThread", () => {
  it("clears the selection when its thread no longer exists", () => {
    expect(dropDeletedThread({ kind: "thread", id: "th_1" }, ["th_2"])).toBeNull();
  });

  it("keeps a thread that still exists, and the comment box", () => {
    const open = { kind: "thread", id: "th_1" } as const;
    expect(dropDeletedThread(open, ["th_1"])).toBe(open);
    const box = { kind: "new", spot: { x: 0.1, y: 0.1 } } as const;
    expect(dropDeletedThread(box, [])).toBe(box);
  });
});
