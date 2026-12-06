import { describe, expect, it, vi } from "vitest";

vi.mock("./pendingRegistrations.js", () => ({ createPendingRegistration: vi.fn(async () => ({ code: "123456", registrationToken: "decoy-token" })) }));
vi.mock("./sendAccountExistsEmail.js", () => ({ sendAccountExistsEmail: vi.fn(async () => true) }));

const { answerRegistrationForExistingEmail } = await import("./registrationForExistingEmail.js");
const { createPendingRegistration } = await import("./pendingRegistrations.js");
const { sendAccountExistsEmail } = await import("./sendAccountExistsEmail.js");

describe("answerRegistrationForExistingEmail", () => {
  it("leaves a decoy pending registration, emails the owner a notice and never the code", async () => {
    const input = { email: "owner@example.com", username: "owner", password: "Passw0rd!x", snapshot: {} };
    expect(await answerRegistrationForExistingEmail(input)).toEqual({ registrationToken: "decoy-token", emailSent: true });
    expect(createPendingRegistration).toHaveBeenCalledWith(input, { decoy: true });
    expect(sendAccountExistsEmail).toHaveBeenCalledWith("owner@example.com");
  });
});
