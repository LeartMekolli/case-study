import { CommentBody } from "@liveblocks/client";
import { describe, expect, it } from "vitest";
import { commentText, emptyListText, filterThreads } from "./threadList";

const body = (...texts: string[]): CommentBody => ({
  version: 1,
  content: texts.map((text) => ({ type: "paragraph", children: [{ text }] })),
});
const thread = (resolved: boolean, day: number, ...texts: string[]) => ({
  resolved,
  createdAt: new Date(2026, 11, day),
  comments: texts.map((t) => ({ body: body(t) })),
});
const NAMES = ["Ann", "Bo"];
const a = thread(false, 1, "Logo too small", "Agreed");
const b = thread(true, 2, "Fix this chart");
const c = thread(false, 3, "Wrong colour");

describe("commentText", () => {
  it("joins paragraphs, links and mentions as plain text", () => {
    expect(
      commentText(
        {
          version: 1,
          content: [
            {
              type: "paragraph",
              children: [
                { text: "See " },
                { type: "link", url: "https://x.io" },
              ],
            },
            {
              type: "paragraph",
              children: [{ type: "mention", kind: "user", id: "user-1" }],
            },
          ],
        },
        NAMES
      )
    ).toBe("See https://x.io @Bo");
  });

  it("uses a link's text when it has one", () => {
    expect(
      commentText(
        {
          version: 1,
          content: [
            {
              type: "paragraph",
              children: [
                { type: "link", url: "https://x.io", text: "the site" },
              ],
            },
          ],
        },
        NAMES
      )
    ).toBe("the site");
  });

  it("shows the id for a mention of someone not in the list", () => {
    expect(
      commentText(
        {
          version: 1,
          content: [
            {
              type: "paragraph",
              children: [{ type: "mention", kind: "user", id: "user-9" }],
            },
          ],
        },
        NAMES
      )
    ).toBe("@user-9");
  });

  it("is empty for a deleted comment (no body)", () => {
    expect(commentText(undefined, NAMES)).toBe("");
  });
});

describe("filterThreads", () => {
  it("shows open / resolved / all, newest first", () => {
    expect(filterThreads([a, b, c], "open", "", NAMES)).toEqual([c, a]);
    expect(filterThreads([a, b, c], "resolved", "", NAMES)).toEqual([b]);
    expect(filterThreads([a, b, c], "all", "", NAMES)).toEqual([c, b, a]);
  });

  it("searches every comment, ignoring case and spaces around", () => {
    expect(filterThreads([a, b, c], "all", "  AGREED ", NAMES)).toEqual([a]);
    expect(filterThreads([a, b, c], "all", "nothing", NAMES)).toEqual([]);
  });

  it("finds a mention by the name it shows", () => {
    const mention = {
      resolved: false,
      createdAt: new Date(2026, 11, 4),
      comments: [
        {
          body: {
            version: 1,
            content: [
              {
                type: "paragraph",
                children: [{ type: "mention", kind: "user", id: "user-0" }],
              },
            ],
          } as CommentBody,
        },
      ],
    };
    expect(filterThreads([a, mention], "all", "ann", NAMES)).toEqual([mention]);
  });

  it("searches within the filter", () => {
    expect(filterThreads([a, b, c], "open", "chart", NAMES)).toEqual([]);
  });
});

describe("emptyListText", () => {
  it("says the search found nothing", () => {
    expect(emptyListText("all", " logo ", true)).toBe(
      'No comments match "logo".'
    );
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
