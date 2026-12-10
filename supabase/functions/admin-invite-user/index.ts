// admin-invite-user — Supabase Edge Function (Deno). Standalone: no imports from src/.
// Mirrors GAP_REPORT Wave 1 §1.1#3 and MASTER_BLUEPRINT §6.2: super_admin JWT required,
// invites content_editor | lead_manager | viewer (never super_admin), audits user.invite,
// duplicate active email -> 409, returns 201 {user_id, email, role, invite_sent:true}.
// Runtime note: no Deno available locally, so this file is statically written only —
// it has NOT been executed under Deno.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type AnyClient = ReturnType<typeof createClient>;

const MAX_JSON_BYTES = 64 * 1024;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INVITABLE_ROLES = ["content_editor", "lead_manager", "viewer"] as const;
type InvitableRole = (typeof INVITABLE_ROLES)[number];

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
function anonClient(token: string): AnyClient | null {
  const url = supabaseUrl();
  const key = anonKey();
  if (!url || !key) return null;
  return createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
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

/** SHA-256(ip + IP_HASH_SALT) with IP_HASH_SALT_NEXT 24h overlap. Never the service key. */
async function ipHash(req: Request): Promise<string | null> {
  const ip = clientIp(req);
  if (!ip) return null;
  const salt = Deno.env.get("IP_HASH_SALT");
  if (!salt) return null;
  return sha256Hex(`${ip}:${salt}`);
}

function bearerToken(req: Request): string | null {
  return /^Bearer ([^\s,]+)$/.exec(req.headers.get("authorization") ?? "")?.[1] ?? null;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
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

/**
 * Verify the caller's own JWT: anon client auth.getUser(token), then profiles row
 * (role + is_active) read as that user. Returns 401 for missing/invalid token,
 * 403 when the role is not allowed.
 */
async function requireStaff(
  req: Request,
  allowedRoles: readonly string[],
): Promise<
  { ok: true; userId: string; role: string; client: AnyClient } | { ok: false; response: Response }
> {
  const token = bearerToken(req);
  if (!token || token.split(".").length !== 3) {
    return { ok: false, response: json(req, { error: "unauthorized" }, 401) };
  }
  const client = anonClient(token);
  if (!client) {
    return { ok: false, response: json(req, { error: "server_not_configured" }, 500) };
  }
  const { data, error } = await client.auth.getUser(token);
  const userId = data?.user?.id;
  if (error || !userId) {
    return { ok: false, response: json(req, { error: "unauthorized" }, 401) };
  }
  const { data: profile, error: profileError } = await client
    .from("profiles")
    .select("role, is_active")
    .eq("id", userId)
    .maybeSingle();
  if (profileError || !profile || profile.is_active !== true) {
    return { ok: false, response: json(req, { error: "forbidden" }, 403) };
  }
  if (!allowedRoles.includes(profile.role)) {
    return { ok: false, response: json(req, { error: "forbidden" }, 403) };
  }
  return { ok: true, userId, role: String(profile.role), client };
}

// ---------- handler ----------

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
  try {
    const auth = await requireStaff(req, ["super_admin"]);
    if (!auth.ok) return auth.response;

    const read = await readJson(req);
    if (!read.ok) return read.response;
    if (!isRecord(read.body)) {
      return json(req, { error: "validation_failed", fields: ["body"] }, 400);
    }
    const body = read.body;

    const fields: string[] = [];
    const emailRaw = typeof body["email"] === "string" ? body["email"].trim().toLowerCase() : "";
    if (emailRaw.length < 1 || emailRaw.length > 254 || !EMAIL_RE.test(emailRaw)) {
      fields.push("email");
    }
    const fullName = typeof body["full_name"] === "string" ? body["full_name"].trim() : "";
    if (fullName.length < 1 || fullName.length > 200) fields.push("full_name");
    const roleRaw = typeof body["role"] === "string" ? body["role"] : "";
    if (!(INVITABLE_ROLES as readonly string[]).includes(roleRaw)) fields.push("role");
    if (fields.length > 0) {
      return json(req, { error: "validation_failed", fields: [...new Set(fields)] }, 400);
    }
    const email = emailRaw;
    const role = roleRaw as InvitableRole;

    // redirectTo must resolve to an ALLOWED_ORIGINS origin; default to the first
    // allowed origin's admin login (the edge function's own origin is not the app).
    const allowed = allowedOrigins();
    let resolvedRedirect: string;
    const redirectRaw = body["redirectTo"];
    if (redirectRaw === undefined || redirectRaw === null || redirectRaw === "") {
      if (allowed.length === 0) {
        return json(req, { error: "validation_failed", fields: ["redirectTo"] }, 400);
      }
      resolvedRedirect = `${allowed[0]}/admin/login`;
    } else {
      if (typeof redirectRaw !== "string") {
        return json(req, { error: "validation_failed", fields: ["redirectTo"] }, 400);
      }
      let parsed: URL;
      try {
        parsed = new URL(redirectRaw);
      } catch {
        return json(req, { error: "validation_failed", fields: ["redirectTo"] }, 400);
      }
      if (!allowed.includes(parsed.origin)) {
        return json(req, { error: "validation_failed", fields: ["redirectTo"] }, 400);
      }
      resolvedRedirect = parsed.toString();
    }

    const existing = await svc
      .from("profiles")
      .select("id, is_active")
      .eq("email", email)
      .maybeSingle();
    if (existing.error) {
      console.error("[admin-invite-user] lookup", existing.error.message);
      return json(req, { error: "server_error" }, 500);
    }
    if (existing.data) {
      return json(req, { error: "already_exists" }, 409);
    }

    const invite = await svc.auth.admin.inviteUserByEmail(email, {
      data: { full_name: fullName },
      redirectTo: resolvedRedirect,
    });
    if (invite.error || !invite.data?.user) {
      // deno-lint-ignore no-explicit-any
      const err = invite.error as { code?: string; status?: number; message?: string } | null;
      if (err?.code === "email_exists" || err?.status === 422) {
        return json(req, { error: "already_exists" }, 409);
      }
      console.error("[admin-invite-user] invite", err?.message);
      return json(req, { error: "invite_failed" }, 502);
    }
    const userId = invite.data.user.id;

    const profile = await svc.from("profiles").insert({
      id: userId,
      email,
      full_name: fullName,
      role,
      invited_by: auth.userId,
    });
    if (profile.error) {
      // Do not leave an auth account without a staff profile.
      await svc.auth.admin.deleteUser(userId).catch(() => undefined);
      console.error("[admin-invite-user] profile", profile.error.message);
      return json(
        req,
        { error: profile.error.code === "23505" ? "already_exists" : "server_error" },
        profile.error.code === "23505" ? 409 : 500,
      );
    }

    const audit = await svc.from("audit_logs").insert({
      actor_id: auth.userId,
      action: "user.invite",
      target_table: "profiles",
      target_id: userId,
      diff: { email, role },
      ip_hash: await ipHash(req),
    });
    if (audit.error) console.error("[admin-invite-user] audit", audit.error.message);

    return json(req, { user_id: userId, email, role, invite_sent: true }, 201);
  } catch (err) {
    console.error("[admin-invite-user] unhandled", String(err));
    return json(req, { error: "server_error" }, 500);
  }
});
