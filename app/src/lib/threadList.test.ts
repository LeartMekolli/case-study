import { CommentBody } from "@liveblocks/client";
import { describe, expect, it } from "vitest";
import {
  commentText,
  emptyListText,
  filterForLink,
  filterThreads,
  threadLink,
} from "./threadList";

const body = (...texts: string[]): CommentBody => ({
  version: 1,
  content: texts.map((text) => ({ type: "paragraph", children: [{ text }] })),
});
const thread = (resolved: boolean, day: number, ...texts: string[]) => ({
  resolved,
  createdAt: new Date(2026, 11, day),
  comments: texts.map((t) => ({ body: body(t) })),
});
const a = thread(false, 1, "Logo too small", "Agreed");
const b = thread(true, 2, "Fix this chart");
const c = thread(false, 3, "Wrong colour");

describe("commentText", () => {
  it("joins paragraphs, links and mentions as plain text", () => {
    expect(
      commentText({
        version: 1,
        content: [
          {
            type: "paragraph",
            children: [{ text: "See " }, { type: "link", url: "https://x.io" }],
          },
          {
            type: "paragraph",
            children: [{ type: "mention", kind: "user", id: "user-1" }],
          },
        ],
      })
    ).toBe("See https://x.io @user-1");
  });

  it("uses a link's text when it has one", () => {
    expect(
      commentText({
        version: 1,
        content: [
          {
            type: "paragraph",
            children: [{ type: "link", url: "https://x.io", text: "the site" }],
          },
        ],
      })
    ).toBe("the site");
  });

  it("is empty for a deleted comment (no body)", () => {
    expect(commentText(undefined)).toBe("");
  });
});

describe("filterThreads", () => {
  it("shows open / resolved / all, newest first", () => {
    expect(filterThreads([a, b, c], "open", "")).toEqual([c, a]);
    expect(filterThreads([a, b, c], "resolved", "")).toEqual([b]);
    expect(filterThreads([a, b, c], "all", "")).toEqual([c, b, a]);
  });

  it("searches every comment, ignoring case and spaces around", () => {
    expect(filterThreads([a, b, c], "all", "  AGREED ")).toEqual([a]);
    expect(filterThreads([a, b, c], "all", "nothing")).toEqual([]);
  });

  it("searches within the filter", () => {
    expect(filterThreads([a, b, c], "open", "chart")).toEqual([]);
  });
});

describe("emptyListText", () => {
  it("says the search found nothing", () => {
    expect(emptyListText("all", " logo ", true)).toBe('No comments match "logo".');
  });

  it("says the filter hides everything", () => {
    expect(emptyListText("resolved", "", true)).toBe("No resolved comments.");
    expect(emptyListText("open", "", true)).toBe("No open comments.");
  });

  it("says how to add one when there are none", () => {
    expect(emptyListText("open", "", false)).toBe(
      "No comments yet. Click the image to add one."
    );
    expect(emptyListText("all", "", false)).toBe(
      "No comments yet. Click the image to add one."
    );
  });
});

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
