import { z } from "zod";
// Client-safe rules for a contact submission; the database enforces the same limits.
export const ATTACHMENT_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/zip",
] as const;
export const ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;
export const PENDING_ATTACHMENT_KEY =
  /^pending\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[A-Za-z0-9._-]{1,120}$/;
const optionalText = (max: number) => z.string().trim().max(max).optional();
export const inquirySubmissionSchema = z.object({
  full_name: z.string().trim().min(2).max(200),
  email: z
    .string()
    .trim()
    .max(320)
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/),
  message: z
    .string()
    .min(1)
    .max(5000)
    .refine((value) => value.trim().length > 0),
  phone: optionalText(50),
  company: optionalText(200),
  project_type: optionalText(100),
  solution_interest: optionalText(100),
  budget_range: optionalText(100),
  timeline: optionalText(100),
  referral_source: optionalText(200),
  source_locale: z.enum(["en", "ar"]).optional(),
  attachment_key: z.string().regex(PENDING_ATTACHMENT_KEY).optional(),
  turnstile_token: z.string().min(1).max(2048),
});
export type InquirySubmission = z.infer<typeof inquirySubmissionSchema>;
export const uploadRequestSchema = z.object({
  action: z.literal("request-upload-url"),
  filename: z.string().trim().min(1).max(200),
  content_type: z.enum(ATTACHMENT_MIME_TYPES),
  size: z.number().int().positive().max(ATTACHMENT_MAX_BYTES),
});
export function safeAttachmentName(filename: string): string {
  const cleaned = filename
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^[-.]+/, "")
    .slice(-100);
  return cleaned || "attachment";
}
