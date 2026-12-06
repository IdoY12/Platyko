import { containsBannedWord } from "./bannedWords.js";

export { containsBannedWord } from "./bannedWords.js";
export const USERNAME_MIN_LEN = 2;
export const USERNAME_MAX_LEN = 25;
export const EMAIL_MIN_LEN = 5;
export const EMAIL_MAX_LEN = 254;
export const PASSWORD_MIN_LEN = 8;
export const PASSWORD_MAX_LEN = 64;
/** bcrypt reads only the first 72 bytes; a longer password would be silently cut (a Hebrew letter is 2 bytes). */
export const PASSWORD_MAX_BYTES = 72;

export const USERNAME_TOO_SHORT = `Username must be at least ${USERNAME_MIN_LEN} characters.`;
export const USERNAME_TOO_LONG = `Username must be at most ${USERNAME_MAX_LEN} characters.`;
export const EMAIL_TOO_SHORT = `Email must be at least ${EMAIL_MIN_LEN} characters.`;
export const EMAIL_TOO_LONG = `Email must be at most ${EMAIL_MAX_LEN} characters.`;
export const PASSWORD_TOO_SHORT = `Password must be at least ${PASSWORD_MIN_LEN} characters.`;
export const PASSWORD_TOO_LONG = `Password must be at most ${PASSWORD_MAX_LEN} characters.`;
export const EMAIL_INVALID = "Enter a valid email address.";
export const USERNAME_TAKEN_MESSAGE = "Username already taken. Please choose another.";
export const EMAIL_TAKEN_MESSAGE = "Email already exists";
export const USERNAME_NOT_ALLOWED = "This username is not allowed.";
export const USERNAME_INVISIBLE_CHARACTERS = "Username cannot contain invisible or control characters.";
export const PASSWORD_TOO_MANY_BYTES = "Password is too long. Letters outside English take more space; use a shorter password.";

/** Control, format (bidi and zero-width) and line or paragraph separator characters: invisible or misleading in a name. */
const INVISIBLE_CHARACTERS = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;

/** True when a name holds a character that is invisible or reorders the text around it. */
export function hasInvisibleCharacters(text: string): boolean {
  return INVISIBLE_CHARACTERS.test(text);
}

/** UTF-8 length, the unit bcrypt counts in. */
export function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (const character of text) {
    const codePoint = character.codePointAt(0) ?? 0;
    bytes += codePoint < 0x80 ? 1 : codePoint < 0x800 ? 2 : codePoint < 0x10000 ? 3 : 4;
  }
  return bytes;
}

/** What the server stores and compares: trimmed, lower-cased. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function passwordPolicyError(password: string): string | null {
  const pl = password.length;
  if (pl < PASSWORD_MIN_LEN) return PASSWORD_TOO_SHORT;
  if (pl > PASSWORD_MAX_LEN) return PASSWORD_TOO_LONG;
  return utf8ByteLength(password) > PASSWORD_MAX_BYTES ? PASSWORD_TOO_MANY_BYTES : null;
}

export function registerValidationError(email: string, username: string, password: string): string | null {
  const el = email.length;
  if (el < EMAIL_MIN_LEN) return EMAIL_TOO_SHORT;
  if (el > EMAIL_MAX_LEN) return EMAIL_TOO_LONG;
  return usernameValidationError(username) ?? passwordPolicyError(password);
}

export function usernameValidationError(username: string): string | null {
  const n = username.length;
  if (n < USERNAME_MIN_LEN) return USERNAME_TOO_SHORT;
  if (n > USERNAME_MAX_LEN) return USERNAME_TOO_LONG;
  if (hasInvisibleCharacters(username)) return USERNAME_INVISIBLE_CHARACTERS;
  return containsBannedWord(username) ? USERNAME_NOT_ALLOWED : null;
}
