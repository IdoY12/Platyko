import { createHash, timingSafeEqual } from "node:crypto";
import { normalizeEmail } from "@project/user-credentials";
import { createRemoteJWKSet, jwtVerify } from "jose";
import config from "config";

const APPLE_ISSUER = "https://appleid.apple.com";
// Module-level so Apple's public keys are fetched once and cached across requests
const appleJwks = createRemoteJWKSet(new URL("https://appleid.apple.com/auth/keys"));

/**
 * The app sends sha256(rawNonce) to Apple and the raw nonce to us; Apple copies what it was given into the
 * token's `nonce` claim. A token minted for another sign-in (a replayed or stolen one) carries another nonce.
 */
export function assertAppleNonce(nonceClaim: unknown, rawNonce: string): void {
  const expected = Buffer.from(createHash("sha256").update(rawNonce).digest("hex"));
  const actual = Buffer.from(typeof nonceClaim === "string" ? nonceClaim : "");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new Error("invalid-apple-nonce");
}

export async function verifyAppleIdentityToken(
  identityToken: string,
  rawNonce: string,
): Promise<{ appleSub: string; email?: string }> {
  const audience = config.get<string>("app.appleBundleId").trim();
  const { payload } = await jwtVerify(identityToken, appleJwks, { issuer: APPLE_ISSUER, audience });
  if (!payload.sub) throw new Error("invalid-apple-token");
  assertAppleNonce(payload.nonce, rawNonce);
  // Apple sends email_verified as boolean or the string "true" depending on the token
  const emailVerified = payload.email_verified === true || payload.email_verified === "true";
  const email = typeof payload.email === "string" && emailVerified ? normalizeEmail(payload.email) : undefined;
  return { appleSub: payload.sub, email };
}
