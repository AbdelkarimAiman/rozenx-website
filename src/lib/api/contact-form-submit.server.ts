import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  ATTACHMENT_MAX_BYTES,
  ATTACHMENT_MIME_TYPES,
  inquirySubmissionSchema,
  PENDING_ATTACHMENT_KEY,
  safeAttachmentName,
  type InquirySubmission,
} from "@/lib/inquiry-schema";
import {
  SUBMISSIONS_PER_EMAIL,
  SUBMISSIONS_PER_VISITOR,
  SUBMISSION_WINDOW_MS,
} from "@/lib/submission-limit";
import {
  clientIp,
  corsHeaders,
  ipHash,
  isRecord,
  jsonResponse,
  readJson,
  sha256Hex,
} from "./http.server";

const BUCKET = "attachments";
const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const MAX_ATTACHMENT_BYTES = 10485760; // 10 MB, mirrors inquiry-schema ATTACHMENT_MAX_BYTES

type RateCheck = { key: string; windowSeconds: number; limit: number };
type RateResult = { limited: boolean; headers: Record<string, string> };

// increment_rate_limit(p_key text, p_window_seconds int) returns integer (wave1 baseline migration).
// It is granted to service_role only and is not present in the generated Database types yet,
// so it is invoked through a minimal structural cast to the service-role client.
type IncrementRateLimitClient = {
  rpc: (
    fn: "increment_rate_limit",
    args: { p_key: string; p_window_seconds: number },
  ) => Promise<{ data: unknown; error: { message: string; code?: string } | null }>;
};
const rpcClient = supabaseAdmin as unknown as IncrementRateLimitClient;

function defaultRateHeaders(): Record<string, string> {
  const now = Date.now();
  return {
    "X-RateLimit-Limit": "5",
    "X-RateLimit-Remaining": "5",
    "X-RateLimit-Reset": String(Math.ceil((now + 600_000) / 1000)),
  };
}

function rateResultHeaders(
  count: number,
  check: RateCheck,
  limited: boolean,
  nowMs: number,
): Record<string, string> {
  const resetAtMs = nowMs + check.windowSeconds * 1000;
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(check.limit),
    "X-RateLimit-Remaining": String(Math.max(0, check.limit - count)),
    "X-RateLimit-Reset": String(Math.ceil(resetAtMs / 1000)),
  };
  if (limited) headers["Retry-After"] = String(Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000)));
  return headers;
}

/**
 * Rate-limit approach (chosen): try the increment_rate_limit RPC for every window.
 * If the RPC errors (unavailable / not yet migrated), fall back to the pre-existing
 * stored-count logic in submission-limit.ts (counts inquiries in the last hour).
 * If that fallback query also fails, log and proceed (fail-open) so a counter outage
 * does not take down legitimate submissions; this is documented here deliberately.
 * Returns null only to signal "RPC failed, use fallback".
 */
async function runRateLimitRpc(checks: RateCheck[]): Promise<RateResult | null> {
  if (checks.length === 0) return { limited: false, headers: defaultRateHeaders() };
  const now = Date.now();
  const results: Array<{ check: RateCheck; count: number }> = [];
  for (const check of checks) {
    const { data, error } = await rpcClient.rpc("increment_rate_limit", {
      p_key: check.key,
      p_window_seconds: check.windowSeconds,
    });
    if (error || typeof data !== "number") {
      console.error(
        "[contact-form-submit] increment_rate_limit",
        error?.message ?? "non-numeric result",
      );
      return null;
    }
    results.push({ check, count: data });
  }
  const exceeded = results.filter((r) => r.count > r.check.limit);
  const pool = exceeded.length > 0 ? exceeded : results;
  const chosen = pool.reduce(
    (best, r) => (r.check.limit - r.count < best.check.limit - best.count ? r : best),
    pool[0]!,
  );
  return {
    limited: exceeded.length > 0,
    headers: rateResultHeaders(chosen.count, chosen.check, exceeded.length > 0, now),
  };
}

// Fallback: counts stored inquiries in the last hour (existing submission-limit.ts rules).
async function submissionLimitFallback(
  ipHashValue: string | null,
  email: string | null,
): Promise<RateResult> {
  try {
    const since = new Date(Date.now() - SUBMISSION_WINDOW_MS).toISOString();
    const checks: Array<{ limit: number; column: "ip_hash" | "email"; value: string }> = [];
    if (email) checks.push({ limit: SUBMISSIONS_PER_EMAIL, column: "email", value: email });
    if (ipHashValue)
      checks.push({ limit: SUBMISSIONS_PER_VISITOR, column: "ip_hash", value: ipHashValue });
    if (checks.length === 0) return { limited: false, headers: defaultRateHeaders() };
    let bestHeaders = defaultRateHeaders();
    for (const check of checks) {
      const base = supabaseAdmin
        .from("inquiries")
        .select("created_at")
        .gte("created_at", since)
        .order("created_at", { ascending: true })
        .limit(check.limit);
      const query =
        check.column === "email"
          ? base.ilike(
              "email",
              check.value.replace(/[\\%_]/g, (m) => `\\${m}`),
            )
          : base.eq("ip_hash", check.value);
      const { data, error } = await query;
      if (error) {
        console.error("[contact-form-submit] limit fallback", error.message);
        return { limited: false, headers: bestHeaders };
      }
      const count = data?.length ?? 0;
      const oldest = data?.[0];
      const windowSeconds = SUBMISSION_WINDOW_MS / 1000;
      if (count >= check.limit && oldest) {
        const resetAtMs = new Date(oldest.created_at).getTime() + SUBMISSION_WINDOW_MS;
        const headers = rateResultHeaders(
          check.limit,
          { key: "", windowSeconds, limit: check.limit },
          true,
          Date.now(),
        );
        headers["X-RateLimit-Reset"] = String(Math.ceil(resetAtMs / 1000));
        headers["Retry-After"] = String(Math.max(1, Math.ceil((resetAtMs - Date.now()) / 1000)));
        return { limited: true, headers };
      }
      const h = rateResultHeaders(
        count,
        { key: "", windowSeconds, limit: check.limit },
        false,
        Date.now(),
      );
      if (
        Number(h["X-RateLimit-Remaining"]) <
        Number(bestHeaders["X-RateLimit-Remaining"] ?? Infinity)
      )
        bestHeaders = h;
    }
    return { limited: false, headers: bestHeaders };
  } catch (error) {
    console.error("[contact-form-submit] limit fallback", error);
    return { limited: false, headers: defaultRateHeaders() };
  }
}

async function applyRateLimit(
  checks: RateCheck[],
  ipHashValue: string | null,
  email: string | null,
): Promise<RateResult> {
  const viaRpc = await runRateLimitRpc(checks);
  if (viaRpc) return viaRpc;
  return submissionLimitFallback(ipHashValue, email);
}

async function verifyTurnstile(secret: string, token: string, ip: string | null): Promise<boolean> {
  const form = new URLSearchParams({ secret, response: token });
  if (ip) form.set("remoteip", ip);
  try {
    const response = await fetch(TURNSTILE_VERIFY_URL, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(5000),
    });
    const result: unknown = await response.json();
    if (!isRecord(result) || result["success"] !== true) return false;
    const hostname = result["hostname"];
    const allowed = (process.env["TURNSTILE_ALLOWED_HOSTNAMES"] ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (allowed.length > 0) {
      if (typeof hostname !== "string" || !allowed.includes(hostname)) return false;
    } else if (typeof hostname !== "string" || hostname === "") {
      return false; // hostname must be present when no allowlist is configured
    }
    const expectedAction = process.env["TURNSTILE_EXPECTED_ACTION"];
    if (expectedAction) {
      if (typeof result["action"] !== "string" || result["action"] !== expectedAction) return false;
    }
    if (typeof result["action"] === "string")
      console.log("[contact-form-submit] turnstile action", result["action"]);
    return true;
  } catch (error) {
    console.error("[contact-form-submit] turnstile", error);
    return false; // fail closed on timeout / network error
  }
}

const EXTENSION_MIME: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  zip: "application/zip",
};

function magicMatches(mime: string, bytes: Uint8Array): boolean | null {
  const starts = (...sig: number[]) =>
    bytes.length >= sig.length && sig.every((b, i) => bytes[i] === b);
  switch (mime) {
    case "application/pdf":
      return starts(0x25, 0x50, 0x44, 0x46); // %PDF
    case "image/png":
      return starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    case "image/jpeg":
      return starts(0xff, 0xd8, 0xff);
    case "application/zip":
      return (
        starts(0x50, 0x4b, 0x03, 0x04) ||
        starts(0x50, 0x4b, 0x05, 0x06) ||
        starts(0x50, 0x4b, 0x07, 0x08)
      );
    case "image/webp": {
      if (bytes.length < 12) return null;
      const riff = bytes.subarray(0, 4),
        webp = bytes.subarray(8, 12);
      return (
        riff.every((b, i) => b === [0x52, 0x49, 0x46, 0x46][i]!) &&
        webp.every((b, i) => b === [0x57, 0x45, 0x42, 0x50][i]!)
      );
    }
    default:
      return null;
  }
}

// Cheap magic-byte check: fetch only the first bytes via a short-lived signed URL + Range.
// Any failure here is non-fatal (the MIME/size checks below still run) and is logged.
async function fetchMagicBytes(key: string): Promise<Uint8Array | null> {
  try {
    const { data, error } = await supabaseAdmin.storage.from(BUCKET).createSignedUrl(key, 60);
    if (error || !data?.signedUrl) return null;
    const response = await fetch(data.signedUrl, {
      headers: { Range: "bytes=0-15" },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok || !response.body) return null;
    const reader = response.body.getReader();
    const { value } = await reader.read();
    await reader.cancel().catch(() => undefined);
    return value ?? null;
  } catch (error) {
    console.error(
      "[contact-form-submit] attachment magic read",
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}

type AttachmentVerdict = { ok: true } | { ok: false; status: number; code: string };

async function verifyAttachment(key: string): Promise<AttachmentVerdict> {
  if (!PENDING_ATTACHMENT_KEY.test(key))
    return { ok: false, status: 400, code: "attachment_invalid" };
  if (!key.startsWith("pending/")) return { ok: false, status: 400, code: "attachment_invalid" };
  const slash = key.lastIndexOf("/");
  const dir = key.slice(0, slash),
    name = key.slice(slash + 1);
  const { data, error } = await supabaseAdmin.storage
    .from(BUCKET)
    .list(dir, { search: name, limit: 5 });
  const object = !error ? (data ?? []).find((o) => o.name === name) : undefined;
  if (!object) return { ok: false, status: 400, code: "attachment_invalid" };
  const metadata =
    (object as { metadata?: { size?: number; mimetype?: string } | null }).metadata ?? null;
  if (typeof metadata?.size === "number" && metadata.size > MAX_ATTACHMENT_BYTES)
    return { ok: false, status: 413, code: "attachment_too_large" };
  const ext = name.slice(name.lastIndexOf(".") + 1).toLowerCase();
  const mime = metadata?.mimetype ?? EXTENSION_MIME[ext] ?? null;
  if (!mime || !(ATTACHMENT_MIME_TYPES as readonly string[]).includes(mime))
    return { ok: false, status: 415, code: "attachment_unsupported_type" };
  const magic = await fetchMagicBytes(key);
  if (magic && magicMatches(mime, magic) === false)
    return { ok: false, status: 415, code: "attachment_unsupported_type" };
  return { ok: true };
}

function rpcArgs(input: InquirySubmission, tokenHash: string, ipHashValue: string | null) {
  const optional = {
    p_phone: input.phone,
    p_company: input.company,
    p_project_type: input.project_type,
    p_solution_interest: input.solution_interest,
    p_budget_range: input.budget_range,
    p_timeline: input.timeline,
    p_source_locale: input.source_locale,
    p_referral_source: input.referral_source,
    p_attachment_url: input.attachment_key,
    p_ip_hash: ipHashValue ?? undefined,
  };
  const present = Object.fromEntries(
    Object.entries(optional).filter(([, v]) => v !== undefined && v !== ""),
  ) as Record<keyof typeof optional, string>;
  return {
    p_full_name: input.full_name,
    p_email: input.email,
    p_message: input.message,
    p_turnstile_token_hash: tokenHash,
    ...present,
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseNotifyRecipients(raw: string | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const email = part.trim();
    const key = email.toLowerCase();
    if (email && EMAIL_RE.test(email) && !seen.has(key)) {
      seen.add(key);
      out.push(email);
    }
  }
  return out;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildNotifyEmailContent(
  inquiryId: string,
  input: InquirySubmission,
  attachmentFilename?: string | null,
): { subject: string; text: string; html: string } {
  const clean = (v: string | undefined | null) => (v && v.trim() ? v.trim() : "—");
  const attachmentText = attachmentFilename ? `Yes — ${attachmentFilename}` : "None";
  const localeLabel = input.source_locale ? input.source_locale.toUpperCase() : "—";
  const adminUrl = "https://rozenx.net/admin/leads";

  const rows: [string, string][] = [
    ["Full Name", clean(input.full_name)],
    ["Email", clean(input.email)],
    ["Phone", clean(input.phone)],
    ["Company", clean(input.company)],
    ["Project Type", clean(input.project_type)],
    ["Solution Interest", clean(input.solution_interest)],
    ["Budget", clean(input.budget_range)],
    ["Timeline", clean(input.timeline)],
    ["Referral Source", clean(input.referral_source)],
    ["Locale", localeLabel],
    ["Attachment", attachmentText],
    ["Inquiry ID", inquiryId],
  ];

  const subject = `New inquiry on rozenx.net — ${input.full_name.trim().slice(0, 80)}${
    input.project_type ? ` (${input.project_type.trim().slice(0, 40)})` : ""
  }`;

  const text = [
    "A new inquiry was submitted on rozenx.net.",
    "",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    "",
    "Message:",
    input.message.trim(),
    "",
    `Review inside Admin: ${adminUrl}`,
  ].join("\n");

  const tableRows = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;color:#6b7280;font-size:13px;white-space:nowrap;vertical-align:top;"><strong>${escapeHtml(label)}</strong></td><td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;color:#111827;font-size:13px;word-break:break-word;">${escapeHtml(value)}</td></tr>`,
    )
    .join("");

  const htmlMessage = escapeHtml(input.message.trim()).replace(/\r?\n/g, "<br />");

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;">
    <div style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
      <div style="padding:20px 24px;background:#5b3df5;color:#ffffff;">
        <h1 style="margin:0;font-size:18px;font-weight:600;">New Inquiry on rozenx.net</h1>
      </div>
      <div style="padding:20px 24px;">
        <table style="width:100%;border-collapse:collapse;margin-bottom:20px;">${tableRows}</table>
        <div style="margin-bottom:24px;">
          <p style="margin:0 0 8px;font-size:13px;font-weight:600;color:#6b7280;">Message</p>
          <div style="padding:14px 16px;background:#f8fafc;border:1px solid #e5e7eb;border-radius:8px;font-size:14px;line-height:1.6;color:#111827;">${htmlMessage}</div>
        </div>
        <a href="${adminUrl}" style="display:inline-block;padding:10px 18px;background:#5b3df5;color:#ffffff;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600;">Open Admin Leads</a>
      </div>
    </div>
  </body>
</html>`;

  return { subject, text, html };
}

/**
 * Owner notification via Resend API when RESEND_API_KEY and NOTIFY_TO_EMAIL are set.
 * NOTIFY_TO_EMAIL accepts a single address or comma-separated list.
 * Optional NOTIFY_FROM_EMAIL overrides the sender. Never logs PII and never fails the request.
 */
async function sendNotifyEmail(
  inquiryId: string,
  input: InquirySubmission,
  attachmentFilename?: string | null,
): Promise<void> {
  try {
    const apiKey = process.env["RESEND_API_KEY"];
    const recipients = parseNotifyRecipients(process.env["NOTIFY_TO_EMAIL"]);
    if (!apiKey || recipients.length === 0) {
      return;
    }
    const from = process.env["NOTIFY_FROM_EMAIL"] || "RoZenX <notifications@rozenx.net>";
    const { subject, text, html } = buildNotifyEmailContent(inquiryId, input, attachmentFilename);
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: recipients,
        reply_to: input.email,
        subject,
        text,
        html,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      console.error("[contact-form-submit] notify resend status", response.status, inquiryId);
    }
  } catch (error) {
    console.error("[contact-form-submit] notify", error instanceof Error ? error.name : "error");
  }
}

// Shape B (and Shape A): exact spec sequence — see docs/GAP_REPORT.md Wave1 §1.1 item 3.
export async function handleContactFormSubmit(request: Request): Promise<Response> {
  if (request.method === "OPTIONS")
    return new Response(null, { status: 204, headers: corsHeaders(request) });
  const cors = corsHeaders(request);
  let rlHeaders: Record<string, string> = defaultRateHeaders();
  const respond = (status: number, body: unknown, extra: Record<string, string> = {}) =>
    jsonResponse(status, body, { ...cors, ...rlHeaders, ...extra });
  const fail = (status: number, code: string, extra: Record<string, string> = {}) =>
    respond(status, { error: code }, extra);
  const mergeResponse = (response: Response) =>
    new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: { ...Object.fromEntries(response.headers.entries()), ...cors, ...rlHeaders },
    });

  const read = await readJson(request);
  if (!read.ok) return mergeResponse(read.response);
  const body = read.body;

  // Shape A: hand out a one-time upload link into attachments/pending/.
  if (isRecord(body) && body["action"] === "request-upload-url") {
    const filename = typeof body["filename"] === "string" ? body["filename"].trim() : "";
    if (!filename || filename.length > 200)
      return respond(400, { error: "validation_failed", fields: ["filename"] });
    const mime =
      typeof body["mime"] === "string"
        ? body["mime"]
        : typeof body["content_type"] === "string"
          ? body["content_type"]
          : null;
    if (!mime) return respond(400, { error: "validation_failed", fields: ["content_type"] });
    if (!(ATTACHMENT_MIME_TYPES as readonly string[]).includes(mime))
      return fail(415, "attachment_unsupported_type");
    const size = body["size"];
    if (typeof size !== "number" || !Number.isInteger(size) || size <= 0)
      return respond(400, { error: "validation_failed", fields: ["size"] });
    if (size > ATTACHMENT_MAX_BYTES) return fail(413, "attachment_too_large");

    const ipHashValue = await ipHash(request);
    const uploadChecks: RateCheck[] = ipHashValue
      ? [
          { key: `rl:ip:${ipHashValue}:upload:600`, windowSeconds: 600, limit: 5 },
          { key: `rl:ip:${ipHashValue}:upload:3600`, windowSeconds: 3600, limit: 15 },
        ]
      : [];
    const rl = await applyRateLimit(uploadChecks, ipHashValue, null);
    rlHeaders = rl.headers;
    if (rl.limited) return fail(429, "rate_limited");

    const key = `pending/${crypto.randomUUID()}/${safeAttachmentName(filename)}`;
    // NOTE: the installed storage SDK's createSignedUploadUrl(path, options) accepts only
    // { upsert } — there is no expiresIn parameter to cap at <=900s here (verified in SDK source).
    const { data, error } = await supabaseAdmin.storage.from(BUCKET).createSignedUploadUrl(key);
    if (error || !data) {
      console.error("[contact-form-submit] upload url", error?.message);
      return fail(500, "upload_url_failed");
    }
    return respond(200, { attachment_key: key, upload_url: data.signedUrl, token: data.token });
  }

  // (1) Parse + Zod validate. Paths only — never echo submitted values.
  const parsed = inquirySubmissionSchema.safeParse(body);
  if (!parsed.success) {
    const fields = [
      ...new Set(parsed.error.issues.map((issue) => String(issue.path[0] ?? "")).filter(Boolean)),
    ];
    return respond(400, { error: "validation_failed", fields });
  }
  const input = parsed.data;
  if (!input.turnstile_token || input.turnstile_token.trim() === "") {
    return respond(400, { error: "validation_failed", fields: ["turnstile_token"] });
  }

  // (2) Honeypot: bots get a fake success; nothing stored, no Turnstile, no email.
  if (isRecord(body) && typeof body["honeypot"] === "string" && body["honeypot"].trim() !== "")
    return respond(200, { ok: true });

  // (3) 4-window rate limit BEFORE Turnstile. Same 429 body regardless of dimension.
  const ipHashValue = await ipHash(request);
  const emailSalt = process.env["IP_HASH_SALT"] ?? "";
  const normalizedEmail = input.email.trim().toLowerCase(); // lower(btrim(email))
  const emailHash = await sha256Hex(`email:${normalizedEmail}:${emailSalt}`);
  const checks: RateCheck[] = [];
  if (ipHashValue) {
    checks.push({ key: `rl:ip:${ipHashValue}:600`, windowSeconds: 600, limit: 5 });
    checks.push({ key: `rl:ip:${ipHashValue}:3600`, windowSeconds: 3600, limit: 15 });
  }
  checks.push({ key: `rl:email:${emailHash}:3600`, windowSeconds: 3600, limit: 3 });
  checks.push({ key: `rl:email:${emailHash}:86400`, windowSeconds: 86400, limit: 10 });
  const rl = await applyRateLimit(checks, ipHashValue, normalizedEmail);
  rlHeaders = rl.headers;
  if (rl.limited) return fail(429, "rate_limited");

  // (4) Turnstile siteverify (fail closed).
  const secret = process.env["TURNSTILE_SECRET_KEY"];
  if (!secret) return fail(503, "turnstile_not_configured");
  if (!(await verifyTurnstile(secret, input.turnstile_token, clientIp(request))))
    return fail(403, "turnstile_failed");

  // (5) Replay: same token hash within 24h. The submit_inquiry RPC also raises 23505.
  const tokenHash = await sha256Hex(input.turnstile_token);
  try {
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const replay = await supabaseAdmin
      .from("inquiries")
      .select("id")
      .eq("turnstile_token_hash", tokenHash)
      .gte("created_at", since24h)
      .limit(1);
    if (replay.error) {
      console.error("[contact-form-submit] replay check", replay.error.message);
      return fail(500, "server_error");
    }
    if ((replay.data?.length ?? 0) > 0) return fail(409, "duplicate_token");
  } catch (error) {
    console.error("[contact-form-submit] replay check", error);
    return fail(500, "server_error");
  }

  // (6) Attachment: must be under pending/, exists, size <= 10 MB, MIME/magic allowlisted.
  if (input.attachment_key) {
    const verdict = await verifyAttachment(input.attachment_key);
    if (!verdict.ok) return fail(verdict.status, verdict.code);
  }

  // (7) submit_inquiry RPC — p_attachment_url receives attachment_key directly.
  const created = await supabaseAdmin.rpc("submit_inquiry", rpcArgs(input, tokenHash, ipHashValue));
  if (created.error || !created.data) {
    if (created.error?.code === "23505") return fail(409, "duplicate_token");
    if (created.error?.code === "23514")
      return respond(400, { error: "validation_failed", fields: [] });
    console.error("[contact-form-submit] submit", created.error?.code, created.error?.message);
    return fail(500, "submit_failed");
  }
  const inquiryId = created.data;

  // (8) Move pending object to <inquiry_id>/<uuid>-<sanitized>; keep pending path on failure.
  if (input.attachment_key) {
    const sanitized = safeAttachmentName(
      input.attachment_key.slice(input.attachment_key.lastIndexOf("/") + 1),
    );
    const finalKey = `${inquiryId}/${crypto.randomUUID()}-${sanitized}`;
    const moved = await supabaseAdmin.storage.from(BUCKET).move(input.attachment_key, finalKey);
    if (moved.error) console.error("[contact-form-submit] move", moved.error.message);
    const linked = await supabaseAdmin
      .from("inquiries")
      .update({ attachment_url: moved.error ? input.attachment_key : finalKey })
      .eq("id", inquiryId);
    if (linked.error) console.error("[contact-form-submit] link", linked.error.message);
  }

  // (9) Analytics (no PII) via the existing analytics_events insert.
  const base = { page_path: "/", locale: input.source_locale ?? null };
  const events = await supabaseAdmin.from("analytics_events").insert([
    {
      ...base,
      event_name: "contact_flow_submit",
      properties: { has_attachment: Boolean(input.attachment_key) },
    },
    {
      ...base,
      event_name: "inquiry_created",
      properties: { project_type: input.project_type ?? null },
    },
    ...(input.referral_source
      ? [
          {
            ...base,
            event_name: "referral_recorded",
            properties: { referral_source: input.referral_source },
          },
        ]
      : []),
  ]);
  if (events.error) console.error("[contact-form-submit] analytics", events.error.message);

  // (10) Owner notification email — best-effort, never fails the request.
  const attachmentFilename = input.attachment_key
    ? safeAttachmentName(input.attachment_key.slice(input.attachment_key.lastIndexOf("/") + 1))
    : null;
  await sendNotifyEmail(inquiryId, input, attachmentFilename);

  // (11) Accepted.
  return respond(202, { inquiry_id: inquiryId, status: "new" });
}
