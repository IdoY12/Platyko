import { createPendingRegistration, type PendingInput } from "./pendingRegistrations.js";
import { sendAccountExistsEmail } from "./sendAccountExistsEmail.js";

/**
 * Sign-up for an address that already has an account (SPEC 3.3, 10.10: no user enumeration). It
 * leaves a decoy pending registration, so verify and resend answer exactly as for a new address
 * (a wrong code, the same cooldown and attempt limits) while no code can ever verify it. The owner
 * gets a notice instead of a code.
 */
export async function answerRegistrationForExistingEmail(input: PendingInput): Promise<{ registrationToken: string; emailSent: boolean }> {
  const { registrationToken } = await createPendingRegistration(input, { decoy: true });
  return { registrationToken, emailSent: await sendAccountExistsEmail(input.email) };
}
