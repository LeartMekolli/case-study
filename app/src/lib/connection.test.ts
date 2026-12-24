import { describe, expect, it } from "vitest";
import {
  canSend,
  CONNECTING,
  connectionMessage,
  FAILED,
  LOAD_FAILED,
  LOST,
} from "./connection";

const fine = {
  crashed: false,
  lost: false,
  failed: false,
  slow: false,
  stuck: false,
};

describe("connectionMessage", () => {
  it("shows nothing when all is fine", () => {
    expect(connectionMessage(fine)).toBeNull();
  });

  it("says connecting when slow", () => {
    expect(connectionMessage({ ...fine, slow: true })).toEqual({
      text: CONNECTING,
      canRetry: false,
    });
  });

  it("says lost when the connection dropped", () => {
    expect(connectionMessage({ ...fine, lost: true })).toEqual({
      text: LOST,
      canRetry: false,
    });
  });

  it("offers retry when failed or stuck", () => {
    const failedMessage = { text: FAILED, canRetry: true };
    expect(connectionMessage({ ...fine, failed: true })).toEqual(failedMessage);
    expect(connectionMessage({ ...fine, stuck: true })).toEqual(failedMessage);
  });

  it("shows the most serious problem", () => {
    const all = { ...fine, lost: true, failed: true, slow: true };
    expect(connectionMessage(all)?.text).toBe(FAILED);
    expect(connectionMessage({ ...fine, lost: true, slow: true })?.text).toBe(
      LOST
    );
  });

  it("offers retry when the comments crashed", () => {
    expect(connectionMessage({ ...fine, crashed: true })).toEqual({
      text: LOAD_FAILED,
      canRetry: true,
    });
  });

  it("a crash wins over every connection problem", () => {
    const everything = {
      crashed: true,
      lost: true,
      failed: true,
      slow: true,
      stuck: true,
    };
    expect(connectionMessage(everything)?.text).toBe(LOAD_FAILED);
  });
});

describe("canSend", () => {
  it("only sends when connected", () => {
    expect(canSend("connected", true)).toBe(true);
    expect(canSend("connecting", true)).toBe(false);
    expect(canSend("reconnecting", true)).toBe(false);
    expect(canSend("disconnected", true)).toBe(false);
    expect(canSend("initial", true)).toBe(false);
  });

  it("never sends when the browser is offline", () => {
    // Liveblocks takes a few seconds to notice; the browser knows at once.
    expect(canSend("connected", false)).toBe(false);
  });
});
