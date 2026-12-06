import { describe, expect, it } from "vitest";
import { redactValue } from "./redactValue.js";

describe("redactValue", () => {
  it("masks friend codes and OAuth code verifiers in request bodies", () => {
    expect(redactValue({ friendCode: "ABCD2345", codeVerifier: "verifier", nested: [{ friendCode: "X" }], username: "otter" })).toEqual({
      friendCode: "***MASKED***",
      codeVerifier: "***MASKED***",
      nested: [{ friendCode: "***MASKED***" }],
      username: "otter",
    });
  });

  it("keeps a status code readable", () => {
    expect(redactValue({ statusCode: 200, code: "123456" })).toEqual({ statusCode: 200, code: "***MASKED***" });
  });
});
