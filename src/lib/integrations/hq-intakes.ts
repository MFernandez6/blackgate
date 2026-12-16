import { z } from "zod";

export const hqIntakeQueue = { status: "SUBMITTED" } as const;

export const hqDraftFields = {
  firstName: true,
  email: true,
} as const;

const emailAddress = z.string().email().max(254);

// For an internal staff draft only; an email address is not consent to send mail.
export function hqDraftRecipient(intake: {
  firstName: string;
  email: string;
}) {
  const firstName = intake.firstName.trim().slice(0, 120);
  const email = emailAddress.safeParse(intake.email.trim());
  if (!firstName || !email.success) return null;

  return { email: email.data, firstName };
}
