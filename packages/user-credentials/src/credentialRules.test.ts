import { describe, expect, it } from "vitest";
import { PASSWORD_MAX_BYTES, PASSWORD_TOO_MANY_BYTES, passwordPolicyError, USERNAME_INVISIBLE_CHARACTERS, usernameValidationError } from "./index.js";

describe("usernames", () => {
  it("refuse bidi controls, zero-width characters and whitespace controls", () => {
    for (const hidden of ["\u202E", "\u2066", "\u200F", "\u200B", "\u200D", "\uFEFF", "\u2060", "\t", "\n", "\u2028", "\u0000"]) {
      expect(usernameValidationError(`ab${hidden}cd`)).toBe(USERNAME_INVISIBLE_CHARACTERS);
    }
  });

  it("accept letters in any script, digits, and plain punctuation", () => {
    expect(usernameValidationError("river_otter-7")).toBeNull();
    expect(usernameValidationError(String.fromCodePoint(0x05d3, 0x05d2, 0x05d9, 0x05dd))).toBeNull();
  });
});

describe("passwords", () => {
  it("refuse more bytes than bcrypt reads, even within the character limit", () => {
    const hebrew = String.fromCodePoint(0x05d0).repeat(40);
    expect(hebrew.length).toBeLessThan(64);
    expect(passwordPolicyError(hebrew)).toBe(PASSWORD_TOO_MANY_BYTES);
    expect(passwordPolicyError(String.fromCodePoint(0x05d0).repeat(PASSWORD_MAX_BYTES / 2))).toBeNull();
    expect(passwordPolicyError("a".repeat(64))).toBeNull();
  });
});
