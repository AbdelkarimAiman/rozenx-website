export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export type ContactErrors = Partial<
  Record<"full_name" | "email" | "message" | "attachment_url" | "consent", string>
>;
export function validateContact(
  data: { full_name: string; email: string; message: string; consent: boolean },
  attachmentBytes = 0,
): ContactErrors {
  const errors: ContactErrors = {};
  if (data.full_name.trim().length < 2 || data.full_name.length > 200) errors.full_name = "name";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) errors.email = "email";
  if (!data.message.trim() || data.message.length > 5000) errors.message = "message";
  if (attachmentBytes > MAX_ATTACHMENT_BYTES) errors.attachment_url = "attachment";
  if (!data.consent) errors.consent = "consent";
  return errors;
}
