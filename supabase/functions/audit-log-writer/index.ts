// audit-log-writer — Supabase Edge Function (Deno). Standalone: no imports from src/.
// Mirrors GAP_REPORT Wave 1 §1.1#3 and MASTER_BLUEPRINT §6.2: service_role ONLY
// (user JWTs rejected), action validated against the locked 16-action vocabulary
// (copied from src/lib/audit-actions.ts), append-only insert into audit_logs.
// Runtime note: no Deno available locally, so this file is statically written only —
// it has NOT been executed under Deno.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type AnyClient = ReturnType<typeof createClient>;

const MAX_JSON_BYTES = 256 * 1024;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Locked audit vocabulary — copy of AUDIT_ACTIONS from src/lib/audit-actions.ts.
// Add nothing here without a blueprint change.
const AUDIT_ACTIONS = [
  "content.update",
  "content.publish",
  "content.delete",
  "section.toggle",
  "lead.status",
  "lead.note",
  "lead.export",
  "user.invite",
  "user.suspend",
  "user.reactivate",
  "user.role_change",
  "settings.update",
  "media.upload",
  "media.delete",
  "system.maintenance_toggle",
  "audit.retention_purge",
] as const;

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

/** Constant-time-ish equality via hashed comparison (mirrors http.server.ts). */
async function secretsEqual(presented: string, secret: string): Promise<boolean> {
  const [a, b] = await Promise.all([sha256Hex(presented), sha256Hex(secret)]);
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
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

// ---------- handler ----------

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { ...corsHeaders(req) } });
  }
  if (req.method !== "POST") {
    return json(req, { error: "method_not_allowed" }, 405, { Allow: "POST, OPTIONS" });
  }
  const svc = serviceClient();
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!svc || !secret || !supabaseUrl()) {
    return json(req, { error: "server_not_configured" }, 500);
  }
  try {
    // Service-to-server callers only: x-service-role-key, or Authorization: Bearer
    // == service key. (apikey fallback mirrors http.serviceRoleCaller; it must still
    // equal the secret, so a user JWT presented as apikey is rejected.) A signed-in
    // user's JWT (e.g. in Authorization) never matches and gets 403.
    const presented =
      req.headers.get("x-service-role-key") ?? bearerToken(req) ?? req.headers.get("apikey");
    if (!presented) {
      return json(req, { error: "unauthorized" }, 401);
    }
    if (!(await secretsEqual(presented, secret))) {
      return json(req, { error: "forbidden" }, 403);
    }

    const read = await readJson(req);
    if (!read.ok) return read.response;
    if (!isRecord(read.body)) {
      return json(req, { error: "validation_failed", fields: ["body"] }, 400);
    }
    const body = read.body;

    const fields: string[] = [];
    const action = typeof body["action"] === "string" ? body["action"] : "";
    if (!(AUDIT_ACTIONS as readonly string[]).includes(action)) fields.push("action");

    let actorId: string | null = null;
    const actorRaw = body["actor_id"];
    if (actorRaw !== undefined && actorRaw !== null && actorRaw !== "") {
      if (typeof actorRaw !== "string" || !UUID_RE.test(actorRaw)) fields.push("actor_id");
      else actorId = actorRaw;
    }

    const targetTable = typeof body["target_table"] === "string" ? body["target_table"].trim() : "";
    if (targetTable.length < 1 || targetTable.length > 100) fields.push("target_table");

    let targetId: string | null = null;
    const targetIdRaw = body["target_id"];
    if (targetIdRaw !== undefined && targetIdRaw !== null && targetIdRaw !== "") {
      if (typeof targetIdRaw !== "string" || targetIdRaw.length > 200) fields.push("target_id");
      else targetId = targetIdRaw;
    }

    let diff: Record<string, unknown> = {};
    const diffRaw = body["diff"];
    if (diffRaw !== undefined && diffRaw !== null) {
      if (!isRecord(diffRaw)) fields.push("diff");
      else diff = diffRaw;
    }

    let ipHashValue: string | null = null;
    const ipHashRaw = body["ip_hash"];
    if (ipHashRaw !== undefined && ipHashRaw !== null && ipHashRaw !== "") {
      if (typeof ipHashRaw !== "string" || ipHashRaw.length > 128) fields.push("ip_hash");
      else ipHashValue = ipHashRaw;
    }

    if (fields.length > 0) {
      return json(req, { error: "validation_failed", fields: [...new Set(fields)] }, 400);
    }

    const { data, error } = await svc
      .from("audit_logs")
      .insert({
        action,
        actor_id: actorId,
        target_table: targetTable,
        target_id: targetId,
        diff,
        ip_hash: ipHashValue ?? (await ipHash(req)),
      })
      .select("id")
      .single();
    if (error) {
      if (error.code === "23503") {
        return json(req, { error: "validation_failed", fields: ["actor_id"] }, 400);
      }
      console.error("[audit-log-writer]", error.code, error.message);
      return json(req, { error: "server_error" }, 500);
    }
    return json(req, { id: data.id }, 201);
  } catch (err) {
    console.error("[audit-log-writer] unhandled", String(err));
    return json(req, { error: "server_error" }, 500);
  }
});
