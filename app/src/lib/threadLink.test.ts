import { describe, expect, it } from "vitest";
import { filterForLink, threadLink } from "./threadLink";

describe("threadLink", () => {
  it("adds the thread to the address, keeping the room", () => {
    expect(threadLink("http://localhost:3000/?exampleId=test", "th_1")).toBe(
      "http://localhost:3000/?exampleId=test&thread=th_1"
    );
  });

  it("replaces an earlier thread", () => {
    expect(threadLink("http://localhost:3000/?thread=th_old", "th_1")).toBe(
      "http://localhost:3000/?thread=th_1"
    );
  });
});

describe("filterForLink", () => {
  it("switches to All when the filter would hide the linked thread", () => {
    expect(filterForLink("open", true)).toBe("all");
    expect(filterForLink("open", false)).toBe("open");
    expect(filterForLink("resolved", false)).toBe("all");
    expect(filterForLink("resolved", true)).toBe("resolved");
    expect(filterForLink("all", true)).toBe("all");
  });
});
