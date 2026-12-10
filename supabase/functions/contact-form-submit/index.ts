// contact-form-submit — Supabase Edge Function (Deno). Standalone: no imports from src/.
// Mirrors GAP_REPORT Wave 1 §1.1#3 and MASTER_BLUEPRINT §6.2 (Shape A + Shape B) and the
// contract of src/lib/api/contact-form-submit.server.ts / http.server.ts.
// Sequence (Shape B): parse -> validate (400 validation_failed + fields[]) -> honeypot fake
// success (200 {ok:true}) -> 4-window RPC rate limit BEFORE Turnstile (429) -> Turnstile
// siteverify (403, fail closed) -> 24h replay check (409) -> attachment verify
// (400/413/415) -> submit_inquiry RPC -> move pending object -> analytics (no PII) ->
// best-effort notify stub -> 202 {inquiry_id, status:'new'}.
// Runtime note: no Deno available locally, so this file is statically written only —
// it has NOT been executed under Deno (see header of sibling functions).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type AnyClient = ReturnType<typeof createClient>;

const BUCKET = "attachments";
const MAX_JSON_BYTES = 64 * 1024;
const ATTACHMENT_MAX_BYTES = 10485760; // 10 MB, matches bucket file_size_limit + inquiry-schema
const ATTACHMENT_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/zip",
];
const PENDING_ATTACHMENT_KEY =
  /^pending\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[A-Za-z0-9._-]{1,120}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

// ---------- shared helpers (duplicated per function; edge functions are standalone) ----------

function allowedOrigins(): string[] {
  return (Deno.env.get("ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin");
  const allowed = allowedOrigins();
  // Exact-match only; never "*", never "null"; no credentials. Falls back to the first
  // configured origin (mirrors http.server.ts) so a disallowed origin is simply blocked
  // by the browser because the echoed value is not its own origin.
  const match = origin && allowed.includes(origin) ? origin : (allowed[0] ?? "");
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Access-Control-Expose-Headers":
      "X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (match && match !== "*") headers["Access-Control-Allow-Origin"] = match;
  return headers;
}

function json(
  req: Request,
  data: unknown,
  status = 200,
  extra: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders(req),
      "content-type": "application/json",
      "cache-control": "no-store",
      ...extra,
    },
  });
}

function supabaseUrl(): string | undefined {
  return Deno.env.get("SUPABASE_URL");
}
function anonKey(): string | undefined {
  return Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
}
function serviceClient(): AnyClient | null {
  const url = supabaseUrl();
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
}

const hex = (buf: ArrayBuffer) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return hex(digest);
}

function clientIp(req: Request): string | null {
  const forwarded =
    req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0];
  return forwarded?.trim() || null;
}

/** SHA-256(ip + IP_HASH_SALT); IP_HASH_SALT_NEXT gives a 24h rotation overlap.
 *  NEVER the service-role key (see http.server.ts ipHashCandidates). */
async function ipHashCandidates(req: Request): Promise<string[]> {
  const ip = clientIp(req);
  if (!ip) return [];
  const out: string[] = [];
  const primary = Deno.env.get("IP_HASH_SALT");
  const next = Deno.env.get("IP_HASH_SALT_NEXT");
  if (primary) out.push(await sha256Hex(`${ip}:${primary}`));
  if (next) out.push(await sha256Hex(`${ip}:${next}`));
  return out;
}

type ReadResult = { ok: true; body: unknown } | { ok: false; response: Response };

async function readJson(req: Request): Promise<ReadResult> {
  if (Number(req.headers.get("content-length") ?? "0") > MAX_JSON_BYTES) {
    return { ok: false, response: json(req, { error: "payload_too_large" }, 413) };
  }
  const text = await req.text();
  if (text.length > MAX_JSON_BYTES) {
    return { ok: false, response: json(req, { error: "payload_too_large" }, 413) };
  }
  try {
    return { ok: true, body: text ? JSON.parse(text) : {} };
  } catch {
    return { ok: false, response: json(req, { error: "invalid_json" }, 400) };
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function safeAttachmentName(filename: string): string {
  const cleaned = filename
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^[-.]+/, "")
    .slice(-100);
  return cleaned || "attachment";
}

function rateLimitHeaders(
  limit: number,
  remaining: number,
  resetAtMs: number,
  nowMs: number,
): Record<string, string> {
  return {
    "X-RateLimit-Limit": String(limit),
    "X-RateLimit-Remaining": String(Math.max(0, remaining)),
    "X-RateLimit-Reset": String(Math.ceil(resetAtMs / 1000)),
    "Retry-After": String(Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000))),
  };
}

// ---------- manual validation (mirrors src/lib/inquiry-schema.ts; no zod import) ----------

interface InquiryInput {
  full_name: string;
  email: string;
  message: string;
  phone?: string;
  company?: string;
  project_type?: string;
  solution_interest?: string;
  budget_range?: string;
  timeline?: string;
  referral_source?: string;
  source_locale?: "en" | "ar";
  attachment_key?: string;
  turnstile_token: string;
}

function validateInquiry(body: Record<string, unknown>): {
  input: InquiryInput | null;
  fields: string[];
} {
  const fields: string[] = [];
  const str = (name: string): string | undefined => {
    const v = body[name];
    if (v === undefined || v === null) return undefined;
    if (typeof v !== "string") {
      fields.push(name);
      return undefined;
    }
    return v;
  };
  const opt = (name: string, max: number): string | undefined => {
    const v = str(name);
    if (v === undefined) return undefined;
    const t = v.trim();
    if (t.length > max) fields.push(name);
    return t === "" ? undefined : t;
  };

  const fullName = str("full_name")?.trim() ?? "";
  if (fullName.length < 2 || fullName.length > 200) fields.push("full_name");

  const email = str("email")?.trim().toLowerCase() ?? "";
  if (email.length === 0 || email.length > 320 || !EMAIL_RE.test(email)) {
    fields.push("email");
  }

  const message = str("message") ?? "";
  if (message.trim().length === 0 || message.length > 5000) fields.push("message");

  const token = str("turnstile_token") ?? "";
  if (token.length === 0 || token.length > 2048) fields.push("turnstile_token");

  const sourceLocale = str("source_locale")?.trim() ?? "";
  if (sourceLocale !== "" && sourceLocale !== "en" && sourceLocale !== "ar") {
    fields.push("source_locale");
  }

  const attachmentKey = str("attachment_key")?.trim() ?? "";
  if (attachmentKey !== "" && !PENDING_ATTACHMENT_KEY.test(attachmentKey)) {
    fields.push("attachment_key");
  }

  if (fields.length > 0) return { input: null, fields: [...new Set(fields)] };

  return {
    fields: [],
    input: {
      full_name: fullName,
      email,
      message,
      phone: opt("phone", 50),
      company: opt("company", 200),
      project_type: opt("project_type", 100),
      solution_interest: opt("solution_interest", 100),
      budget_range: opt("budget_range", 100),
      timeline: opt("timeline", 100),
      referral_source: opt("referral_source", 200),
      source_locale: sourceLocale === "" ? undefined : (sourceLocale as "en" | "ar"),
      attachment_key: attachmentKey === "" ? undefined : attachmentKey,
      turnstile_token: token,
    },
  };
}

// ---------- rate limiting via increment_rate_limit RPC (service_role only) ----------

interface WindowCheck {
  key: string;
  limit: number;
  windowSeconds: number;
}

/**
 * Increment each window in order; stop at the first trip so later windows are not
 * polluted by a rejected request. Keys carry the window length suffix because the
 * RPC buckets by key alone (key, window_start, count).
 * Fail-closed: if the RPC errors we return 429 rather than letting submissions through
 * unchecked — a limiter outage should not become an open spam path.
 */
async function checkRateLimits(
  req: Request,
  svc: AnyClient,
  windows: WindowCheck[],
): Promise<{ limited: Response | null; headers: Record<string, string> }> {
  const now = Date.now();
  let headers: Record<string, string> = {};
  for (const w of windows) {
    const resetAt = now + w.windowSeconds * 1000;
    const { data: count, error } = await svc.rpc("increment_rate_limit", {
      p_key: w.key,
      p_window_seconds: w.windowSeconds,
    });
    if (error || typeof count !== "number") {
      console.error("[contact-form-submit] rate-limit rpc", error?.message);
      return {
        limited: json(req, { error: "rate_limited" }, 429, {
          "X-RateLimit-Limit": String(w.limit),
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": String(Math.ceil(resetAt / 1000)),
          "Retry-After": "60",
        }),
        headers,
      };
    }
    headers = rateLimitHeaders(w.limit, w.limit - count, resetAt, now);
    if (count > w.limit) {
      return { limited: json(req, { error: "rate_limited" }, 429, headers), headers };
    }
  }
  return { limited: null, headers };
}

// ---------- Turnstile ----------

async function verifyTurnstile(secret: string, token: string, ip: string | null): Promise<boolean> {
  const form = new URLSearchParams({ secret, response: token });
  if (ip) form.set("remoteip", ip);
  try {
    const res = await fetch(TURNSTILE_VERIFY_URL, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(5000),
    });
    const result: unknown = await res.json();
    if (!isRecord(result) || result["success"] !== true) return false;
    const allowedHosts = (Deno.env.get("TURNSTILE_ALLOWED_HOSTNAMES") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (allowedHosts.length > 0) {
      const hostname = typeof result["hostname"] === "string" ? result["hostname"] : "";
      if (!allowedHosts.includes(hostname)) return false;
    }
    const expectedAction = Deno.env.get("TURNSTILE_EXPECTED_ACTION") ?? "";
    if (expectedAction) {
      const action = typeof result["action"] === "string" ? result["action"] : "";
      if (action !== expectedAction) return false;
    }
    return true;
  } catch (err) {
    console.error("[contact-form-submit] turnstile", String(err));
    return false; // fail closed on timeout / network error
  }
}

// ---------- attachment verification ----------

interface ObjectMeta {
  exists: boolean;
  size?: number;
  mime?: string;
  verified: boolean;
}

/**
 * Stat the pending object. Prefer storage `.info()` when the client exposes it;
 * otherwise fall back to `list()` metadata (size / mimetype may be absent on some
 * storage backends — when metadata is unavailable we skip size/MIME re-checks and
 * rely on the bucket file_size_limit + allowed_mime_types enforced at upload time).
 * GAP (deferred): magic-bytes sniffing is NOT done here; content-type metadata can
 * be spoofed, so a future pass should download the first bytes and sniff signatures.
 */
async function statAttachment(svc: AnyClient, key: string): Promise<ObjectMeta> {
  const storage = svc.storage.from(BUCKET);
  // deno-lint-ignore no-explicit-any
  const anyStorage = storage as {
    info?: (key: string) => Promise<{ data: unknown; error: unknown }>;
    list?: (prefix: string) => Promise<{ data: unknown; error: unknown }>;
  };
  if (typeof anyStorage.info === "function") {
    try {
      const { data, error } = await anyStorage.info(key);
      if (!error && data) {
        const mime =
          (typeof data.contentType === "string" && data.contentType) ||
          (typeof data.mimeType === "string" && data.mimeType) ||
          (typeof data.content_type === "string" && data.content_type) ||
          undefined;
        return {
          exists: true,
          size: typeof data.size === "number" ? data.size : undefined,
          mime,
          verified: !!mime,
        };
      }
    } catch {
      // fall through to list()
    }
  }
  const slash = key.lastIndexOf("/");
  const { data, error } = await storage.list(key.slice(0, slash), {
    search: key.slice(slash + 1),
    limit: 5,
  });
  if (error || !data) return { exists: false, verified: false };
  // deno-lint-ignore no-explicit-any
  const found = data.find((o: unknown) => (o as { name?: string })?.name === key.slice(slash + 1));
  if (!found) return { exists: false, verified: false };
  const meta = isRecord(found.metadata) ? found.metadata : {};
  const size = typeof meta["size"] === "number" ? meta["size"] : undefined;
  const mime = typeof meta["mimetype"] === "string" ? meta["mimetype"] : undefined;
  if (mime) {
    return { exists: true, size, mime, verified: true };
  }
  // Metadata absent: download first bytes and sniff magic; fail closed if cannot verify.
  try {
    const { data: signed, error: sErr } = await storage.createSignedUrl(key, 60);
    if (sErr || !signed?.signedUrl) return { exists: true, size, verified: false };
    const res = await fetch(signed.signedUrl, { headers: { Range: "bytes=0-15" } });
    if (!res.ok || !res.body) return { exists: true, size, verified: false };
    const reader = res.body.getReader();
    const { value } = await reader.read();
    await reader.cancel().catch(() => undefined);
    const bytes = value ?? new Uint8Array();
    // sniff
    const starts = (...sig: number[]) =>
      bytes.length >= sig.length && sig.every((b, i) => bytes[i] === b);
    let sniffed: string | undefined;
    if (starts(0x25, 0x50, 0x44, 0x46)) sniffed = "application/pdf";
    else if (starts(0x89, 0x50, 0x4e, 0x47)) sniffed = "image/png";
    else if (starts(0xff, 0xd8, 0xff)) sniffed = "image/jpeg";
    else if (starts(0x50, 0x4b, 0x03, 0x04)) sniffed = "application/zip";
    if (!sniffed) return { exists: true, size, verified: false };
    return { exists: true, size, mime: sniffed, verified: true };
  } catch {
    return { exists: true, size, verified: false };
  }
}

// ---------- notification (best-effort stub; transport deferred) ----------

/**
 * TODO(transport): wire a real sender (Resend/SMTP/…) here. Until then this only
 * logs the inquiry_id — never PII, never the message body. Presence-gated on
 * NOTIFY_TO_EMAIL so a missing env is a deliberate no-op, not an error. A failed
 * notification must never drop an already-saved inquiry, so callers swallow errors.
 */
async function notifyInquiry(inquiryId: string): Promise<void> {
  const to = Deno.env.get("NOTIFY_TO_EMAIL");
  if (!to) {
    console.log("[contact-form-submit] notify skipped (NOTIFY_TO_EMAIL unset)", inquiryId);
    return;
  }
  console.log("[contact-form-submit] notify queued", { inquiry_id: inquiryId });
}

// ---------- Shape A: request-upload-url ----------

async function requestUploadUrl(
  req: Request,
  svc: AnyClient,
  body: Record<string, unknown>,
): Promise<Response> {
  const fields: string[] = [];
  const filename = typeof body["filename"] === "string" ? body["filename"].trim() : "";
  if (filename.length < 1 || filename.length > 200) fields.push("filename");
  const mimeRaw = body["content_type"] ?? body["mime"];
  const mime = typeof mimeRaw === "string" ? mimeRaw : "";
  if (!ATTACHMENT_MIME_TYPES.includes(mime)) fields.push("content_type");
  const size = body["size"];
  if (typeof size !== "number" || !Number.isInteger(size) || size <= 0) fields.push("size");
  if (fields.length > 0) {
    return json(req, { error: "validation_failed", fields: [...new Set(fields)] }, 400);
  }
  if ((size as number) > ATTACHMENT_MAX_BYTES) {
    return json(req, { error: "attachment_too_large" }, 413);
  }
  // Rate-limit upload-url minting per IP hash (dedicated key prefix so it does not
  // consume the submission budget). Fail-closed like the submission limiter.
  const candidates = await ipHashCandidates(req);
  if (candidates[0]) {
    const limited = await checkRateLimits(req, svc, [
      { key: `rl:upload:ip:${candidates[0]}:600`, limit: 5, windowSeconds: 600 },
      { key: `rl:upload:ip:${candidates[0]}:3600`, limit: 15, windowSeconds: 3600 },
    ]);
    if (limited.limited) return limited.limited;
  }
  const key = `pending/${crypto.randomUUID()}/${safeAttachmentName(filename)}`;
  const { data, error } = await svc.storage.from(BUCKET).createSignedUploadUrl(key);
  if (error || !data) {
    console.error("[contact-form-submit] upload url", error?.message);
    return json(req, { error: "upload_url_failed" }, 500);
  }
  return json(req, { attachment_key: key, upload_url: data.signedUrl, token: data.token }, 200);
}

// ---------- Shape B: submit inquiry ----------

async function submitInquiry(
  req: Request,
  svc: AnyClient,
  body: Record<string, unknown>,
): Promise<Response> {
  const { input, fields } = validateInquiry(body);
  if (!input) {
    return json(req, { error: "validation_failed", fields }, 400);
  }
  // Honeypot: bots that fill the hidden field get a fake success — nothing stored,
  // no Turnstile call, no email (checked after validation per GAP §1.1#3 ordering).
  if (typeof body["honeypot"] === "string" && body["honeypot"].trim() !== "") {
    return json(req, { ok: true }, 200);
  }

  const candidates = await ipHashCandidates(req);
  const ipHash = candidates[0] ?? null;
  const emailSalt = Deno.env.get("IP_HASH_SALT") ?? "";
  const emailHash = await sha256Hex(`email:${input.email}:${emailSalt}`);

  const windows: WindowCheck[] = [];
  if (ipHash) {
    windows.push(
      { key: `rl:ip:${ipHash}:600`, limit: 5, windowSeconds: 600 },
      { key: `rl:ip:${ipHash}:3600`, limit: 15, windowSeconds: 3600 },
    );
  }
  windows.push(
    { key: `rl:email:${emailHash}:3600`, limit: 3, windowSeconds: 3600 },
    { key: `rl:email:${emailHash}:86400`, limit: 10, windowSeconds: 86400 },
  );
  const limited = await checkRateLimits(req, svc, windows);
  if (limited.limited) return limited.limited;

  const secret = Deno.env.get("TURNSTILE_SECRET_KEY");
  if (!secret) return json(req, { error: "turnstile_not_configured" }, 503);
  if (!(await verifyTurnstile(secret, input.turnstile_token, clientIp(req)))) {
    return json(req, { error: "turnstile_failed" }, 403, limited.headers);
  }

  const tokenHash = await sha256Hex(input.turnstile_token);
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const replay = await svc
    .from("inquiries")
    .select("id")
    .eq("turnstile_token_hash", tokenHash)
    .gt("created_at", since)
    .limit(1);
  if (replay.error) {
    console.error("[contact-form-submit] replay check", replay.error.message);
    return json(req, { error: "server_error" }, 500, limited.headers);
  }
  if ((replay.data ?? []).length > 0) {
    return json(req, { error: "duplicate_token" }, 409, limited.headers);
  }

  if (input.attachment_key) {
    const stat = await statAttachment(svc, input.attachment_key);
    if (!stat.exists) {
      return json(req, { error: "attachment_invalid" }, 400, limited.headers);
    }
    if (stat.size !== undefined && stat.size > ATTACHMENT_MAX_BYTES) {
      return json(req, { error: "attachment_too_large" }, 413, limited.headers);
    }
    if (!stat.verified) {
      return json(req, { error: "unsupported_media_type" }, 415, limited.headers);
    }
    if (stat.mime !== undefined && !ATTACHMENT_MIME_TYPES.includes(stat.mime)) {
      return json(req, { error: "unsupported_media_type" }, 415, limited.headers);
    }
  }

  const args: Record<string, unknown> = {
    p_full_name: input.full_name,
    p_email: input.email,
    p_message: input.message,
    p_turnstile_token_hash: tokenHash,
  };
  const optional: Record<string, unknown> = {
    p_phone: input.phone,
    p_company: input.company,
    p_project_type: input.project_type,
    p_solution_interest: input.solution_interest,
    p_budget_range: input.budget_range,
    p_timeline: input.timeline,
    p_attachment_url: input.attachment_key,
    p_source_locale: input.source_locale,
    p_referral_source: input.referral_source,
    p_ip_hash: ipHash ?? undefined,
  };
  for (const [k, v] of Object.entries(optional)) {
    if (v !== undefined && v !== "") args[k] = v;
  }

  const created = await svc.rpc("submit_inquiry", args);
  if (created.error || !created.data) {
    if (created.error?.code === "23505") {
      return json(req, { error: "duplicate_token" }, 409, limited.headers);
    }
    if (created.error?.code === "23514") {
      return json(req, { error: "validation_failed", fields: [] }, 400, limited.headers);
    }
    console.error(
      "[contact-form-submit] submit_inquiry",
      created.error?.code,
      created.error?.message,
    );
    return json(req, { error: "server_error" }, 500, limited.headers);
  }
  const inquiryId = String(created.data);

  if (input.attachment_key) {
    const filename = input.attachment_key.slice(input.attachment_key.lastIndexOf("/") + 1);
    const finalKey = `${inquiryId}/${crypto.randomUUID()}-${safeAttachmentName(filename)}`;
    const moved = await svc.storage.from(BUCKET).move(input.attachment_key, finalKey);
    if (moved.error) {
      console.error("[contact-form-submit] move", moved.error.message);
      // Keep the pending path already stored by submit_inquiry for a later retry.
    } else {
      const linked = await svc
        .from("inquiries")
        .update({ attachment_url: finalKey })
        .eq("id", inquiryId);
      if (linked.error) {
        console.error("[contact-form-submit] link", linked.error.message);
      }
    }
  }

  const base = { page_path: "/", locale: input.source_locale ?? null };
  const events = await svc.from("analytics_events").insert([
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

  try {
    await notifyInquiry(inquiryId);
  } catch (err) {
    console.error("[contact-form-submit] notify", String(err));
  }

  return json(req, { ok: true, inquiry_id: inquiryId, status: "new" }, 202, limited.headers);
}

// ---------- entrypoint ----------

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { ...corsHeaders(req) } });
  }
  if (req.method !== "POST") {
    return json(req, { error: "method_not_allowed" }, 405, { Allow: "POST, OPTIONS" });
  }
  const svc = serviceClient();
  if (!svc || !supabaseUrl() || !anonKey()) {
    return json(req, { error: "server_not_configured" }, 500);
  }
  const read = await readJson(req);
  if (!read.ok) return read.response;
  if (!isRecord(read.body)) {
    return json(req, { error: "validation_failed", fields: ["body"] }, 400);
  }
  try {
    if (read.body["action"] === "request-upload-url") {
      return await requestUploadUrl(req, svc, read.body);
    }
    return await submitInquiry(req, svc, read.body);
  } catch (err) {
    console.error("[contact-form-submit] unhandled", String(err));
    return json(req, { error: "server_error" }, 500);
  }
});
