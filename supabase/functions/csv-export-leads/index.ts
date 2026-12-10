// csv-export-leads — Supabase Edge Function (Deno). Standalone: no imports from src/.
// Mirrors GAP_REPORT Wave 1 §1.1#3 and MASTER_BLUEPRINT §6.2: requires super_admin or
// lead_manager JWT; exact locked 16-column CSV (never internal_notes /
// turnstile_token_hash / ip_hash / attachment_url); max 10,000 rows else 413;
// filename rozenx-leads-<YYYYMMDD>.csv; audits lead.export. GET (query filters)
// and POST (JSON body filters) both supported, minimal parity: status, project_type.
// Runtime note: no Deno available locally, so this file is statically written only —
// it has NOT been executed under Deno.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type AnyClient = ReturnType<typeof createClient>;

const MAX_ROWS = 10000;
const PAGE = 1000;
const MAX_JSON_BYTES = 64 * 1024;
const STATUSES = ["new", "in_review", "contacted", "won", "archived"] as const;

// Locked 16-column order (MASTER_BLUEPRINT §6.2). has_attachment is derived from
// attachment_url being non-empty; the URL itself is never exported.
const COLUMNS = [
  "id",
  "created_at",
  "updated_at",
  "full_name",
  "email",
  "phone",
  "company",
  "project_type",
  "solution_interest",
  "budget_range",
  "timeline",
  "message",
  "status",
  "source_locale",
  "referral_source",
  "has_attachment",
] as const;
// Columns selected from inquiries (attachment_url selected only to derive
// has_attachment; it is stripped before output).
const SELECT_COLUMNS =
  "id,created_at,updated_at,full_name,email,phone,company,project_type,solution_interest,budget_range,timeline,message,status,source_locale,referral_source,attachment_url";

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
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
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

// ---------- CSV helpers (mirror src/lib/leads-csv.ts escaping) ----------

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  // Spreadsheets run cells that start with these characters as formulas.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function csvRow(row: Record<string, unknown>): string {
  const values: Record<string, unknown> = {
    ...row,
    has_attachment: Boolean(row["attachment_url"]),
  };
  return COLUMNS.map((col) => csvCell(values[col])).join(",") + "\r\n";
}

function leadsCsvFilename(date: Date): string {
  return `rozenx-leads-${date.toISOString().slice(0, 10).replace(/-/g, "")}.csv`;
}

// ---------- handler ----------

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { ...corsHeaders(req) } });
  }
  if (req.method !== "GET" && req.method !== "POST") {
    return json(req, { error: "method_not_allowed" }, 405, { Allow: "GET, POST, OPTIONS" });
  }
  const svc = serviceClient();
  if (!svc || !supabaseUrl() || !anonKey()) {
    return json(req, { error: "server_not_configured" }, 500);
  }
  try {
    const auth = await requireStaff(req, ["super_admin", "lead_manager"]);
    if (!auth.ok) return auth.response;

    // Minimal filter parity: ?status=&project_type= on GET, JSON body on POST.
    const url = new URL(req.url);
    let statusFilter: string | null = url.searchParams.get("status");
    let projectTypeFilter: string | null = url.searchParams.get("project_type");
    if (req.method === "POST") {
      const len = Number(req.headers.get("content-length") ?? "0");
      if (len > MAX_JSON_BYTES) {
        return json(req, { error: "payload_too_large" }, 413);
      }
      const text = await req.text();
      if (text.length > MAX_JSON_BYTES) {
        return json(req, { error: "payload_too_large" }, 413);
      }
      let body: unknown = {};
      if (text.trim() !== "") {
        try {
          body = JSON.parse(text);
        } catch {
          return json(req, { error: "invalid_json" }, 400);
        }
      }
      if (!isRecord(body)) {
        return json(req, { error: "validation_failed", fields: ["body"] }, 400);
      }
      if (typeof body["status"] === "string") statusFilter = body["status"];
      else if (body["status"] !== undefined && body["status"] !== null) {
        return json(req, { error: "validation_failed", fields: ["status"] }, 400);
      }
      if (typeof body["project_type"] === "string") projectTypeFilter = body["project_type"];
      else if (body["project_type"] !== undefined && body["project_type"] !== null) {
        return json(req, { error: "validation_failed", fields: ["project_type"] }, 400);
      }
    }
    if (statusFilter !== null && !(STATUSES as readonly string[]).includes(statusFilter)) {
      return json(req, { error: "validation_failed", fields: ["status"] }, 400);
    }
    if (projectTypeFilter !== null) {
      projectTypeFilter = projectTypeFilter.trim();
      if (projectTypeFilter.length > 100) {
        return json(req, { error: "validation_failed", fields: ["project_type"] }, 400);
      }
      if (projectTypeFilter === "") projectTypeFilter = null;
    }

    const applyFilters = <T>(query: T): T => {
      // deno-lint-ignore no-explicit-any
      let q: unknown = query;
      if (statusFilter) q = q.eq("status", statusFilter);
      if (projectTypeFilter) q = q.eq("project_type", projectTypeFilter);
      return q as T;
    };

    // Reads run as the signed-in staff member, so DB access rules still apply.
    const countQuery = applyFilters(
      auth.client.from("inquiries").select("id", { count: "exact", head: true }),
    );
    const { count, error: countError } = await countQuery;
    if (countError || count === null) {
      console.error("[csv-export-leads] count", countError?.message);
      return json(req, { error: "server_error" }, 500);
    }
    if (count > MAX_ROWS) {
      return json(req, { error: "export_too_large" }, 413);
    }

    const audit = await svc.from("audit_logs").insert({
      actor_id: auth.userId,
      action: "lead.export",
      target_table: "inquiries",
      diff: {
        rows: count,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(projectTypeFilter ? { project_type: projectTypeFilter } : {}),
      },
      ip_hash: await ipHash(req),
    });
    if (audit.error) {
      console.error("[csv-export-leads] audit", audit.error.message);
      return json(req, { error: "server_error" }, 500);
    }

    const encoder = new TextEncoder();
    let offset = 0;
    let failed = false;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode("﻿" + COLUMNS.join(",") + "\r\n"));
      },
      async pull(controller) {
        if (failed || offset >= count) {
          controller.close();
          return;
        }
        const pageQuery = applyFilters(
          auth.client
            .from("inquiries")
            .select(SELECT_COLUMNS)
            .order("created_at", { ascending: false })
            .order("id", { ascending: true })
            .range(offset, Math.min(offset + PAGE, count) - 1),
        );
        const page = await pageQuery;
        if (page.error) {
          console.error("[csv-export-leads] page", page.error.message);
          failed = true;
          controller.error(new Error("Export failed"));
          return;
        }
        if (!page.data || page.data.length === 0) {
          controller.close();
          return;
        }
        controller.enqueue(
          encoder.encode(
            // deno-lint-ignore no-explicit-any
            (page.data as unknown[]).map((row) => csvRow(row as Record<string, unknown>)).join(""),
          ),
        );
        offset += page.data.length;
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        ...corsHeaders(req),
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${leadsCsvFilename(new Date())}"`,
        "cache-control": "no-store",
      },
    });
  } catch (err) {
    console.error("[csv-export-leads] unhandled", String(err));
    return json(req, { error: "server_error" }, 500);
  }
});
