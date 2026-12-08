import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { appleAuthBodySchema } from "../validators/appleAuthValidators.js";
import { assertAppleNonce } from "./appleIdTokenVerify.js";

const rawNonce = "0123456789abcdef0123456789abcdef";
const hashed = createHash("sha256").update(rawNonce).digest("hex");

describe("Apple identity token nonce", () => {
  it("accepts a token whose nonce claim is the SHA-256 of the raw nonce", () => {
    expect(() => assertAppleNonce(hashed, rawNonce)).not.toThrow();
  });

  it("rejects a missing, non-string, raw or foreign nonce claim", () => {
    for (const claim of [undefined, 42, rawNonce, hashed.replace(/^./, "0"), "", createHash("sha256").update("other").digest("hex")]) {
      expect(() => assertAppleNonce(claim, rawNonce)).toThrow("invalid-apple-nonce");
    }
  });

  it("requires the raw nonce in the request body", () => {
    expect(appleAuthBodySchema.safeParse({ identityToken: "token" }).success).toBe(false);
    expect(appleAuthBodySchema.safeParse({ identityToken: "token", nonce: "short" }).success).toBe(false);
    expect(appleAuthBodySchema.safeParse({ identityToken: "token", nonce: rawNonce }).success).toBe(true);
  });
});
