import { AxiosError } from "axios";
import { describe, expect, it } from "vitest";
(globalThis as { __DEV__?: boolean }).__DEV__ = false;
import { failureStatus } from "./useRemoteData";

const httpError = (status: number) => new AxiosError("failed", "ERR_BAD_REQUEST", undefined, undefined, { status } as never);

describe("failureStatus", () => {
  it("treats 404 and 403 as not found", () => {
    expect(failureStatus(httpError(404))).toBe("notFound");
    expect(failureStatus(httpError(403))).toBe("notFound");
  });

  it("treats server errors, rate limits and network failures as failed", () => {
    expect(failureStatus(httpError(500))).toBe("failed");
    expect(failureStatus(httpError(429))).toBe("failed");
    expect(failureStatus(new AxiosError("Network Error", "ERR_NETWORK"))).toBe("failed");
    expect(failureStatus(new Error("boom"))).toBe("failed");
  });
});
