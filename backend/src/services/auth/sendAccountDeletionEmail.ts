import { buildCodeEmailHtml } from "./codeEmailHtml.js";
import { OTP_CODE_TTL_MINUTES } from "./otpCodes.js";
import { sendBrandedEmail } from "./sendBrandedEmail.js";

const TITLE = "Confirm deleting your account";
const IGNORE_NOTE = "Didn't ask to delete your account? Ignore this email and your account stays as it is. Consider signing in and changing your password.";

/** The 6-digit code a social-only account types to confirm its deletion (SPEC 4.3); see sendBrandedEmail for the no-throw contract. */
export function sendAccountDeletionCodeEmail(toEmail: string, code: string): Promise<boolean> {
  return sendBrandedEmail({
    toEmail,
    subject: "Your Platyko account deletion code",
    text: [TITLE, "", `Your Platyko account deletion code: ${code}`, "", `Enter it in the app within ${OTP_CODE_TTL_MINUTES} minutes to delete your account for good.`, "", IGNORE_NOTE].join("\n"),
    html: buildCodeEmailHtml({
      code,
      previewText: `Your Platyko account deletion code is ${code} &mdash; it expires in ${OTP_CODE_TTL_MINUTES} minutes.`,
      title: TITLE,
      subtitle: "Enter this code in the app to delete your account and its data for good.",
      footerNote: "Didn&rsquo;t ask to delete your account? Ignore this email and your account stays as it is.",
    }),
    logTag: "account-deletion-code",
  });
}
