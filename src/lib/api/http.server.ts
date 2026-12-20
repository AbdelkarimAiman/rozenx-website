import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type StaffRole = Database["public"]["Enums"]["role"];
export type StaffAuth =
  | { ok: true; userId: string; role: StaffRole; supabase: SupabaseClient<Database> }
  | { ok: false; response: Response };

export function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get("origin");
  const allowed = (process.env["ALLOWED_ORIGINS"] ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const match = origin && allowed.includes(origin) ? origin : (allowed[0] ?? "");
  return {
    "Access-Control-Allow-Origin": match,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Access-Control-Expose-Headers":
      "X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}
export function jsonResponse(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
}
export const jsonError = (status: number, error: string, headers: Record<string, string> = {}) =>
  jsonResponse(status, { error }, headers);

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
export async function readJson(
  request: Request,
  maxBytes = 64 * 1024,
): Promise<{ ok: true; body: unknown } | { ok: false; response: Response }> {
  if (Number(request.headers.get("content-length") ?? "0") > maxBytes)
    return { ok: false, response: jsonError(413, "Request too large") };
  const text = await request.text();
  if (text.length > maxBytes) return { ok: false, response: jsonError(413, "Request too large") };
  try {
    return { ok: true, body: text ? JSON.parse(text) : {} };
  } catch {
    return { ok: false, response: jsonError(400, "Invalid JSON") };
  }
}

export function bearerToken(request: Request): string | null {
  return /^Bearer ([^\s,]+)$/.exec(request.headers.get("authorization") ?? "")?.[1] ?? null;
}

const hex = (buffer: ArrayBuffer) =>
  [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
export async function sha256Hex(value: string): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}
export async function hmacHex(secret: string, value: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}
export function clientIp(request: Request): string | null {
  const forwarded =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0];
  return forwarded?.trim() || null;
}
/** SHA-256(ip + IP_HASH_SALT). IP_HASH_SALT_NEXT provides a 24h overlap so rotating
 *  the salt does not instantly orphan in-flight rate-limit buckets. NEVER the service key. */
export async function ipHashFor(ip: string, salt?: string): Promise<string> {
  const primary = salt ?? process.env["IP_HASH_SALT"];
  if (!primary) return "";
  return sha256Hex(`${ip}:${primary}`);
}
export async function ipHash(request: Request): Promise<string | null> {
  const ip = clientIp(request);
  if (!ip) return null;
  return ipHashFor(ip) || null;
}
export async function ipHashCandidates(request: Request): Promise<string[]> {
  const ip = clientIp(request);
  if (!ip) return [];
  const out: string[] = [];
  const primary = process.env["IP_HASH_SALT"];
  const next = process.env["IP_HASH_SALT_NEXT"];
  if (primary) out.push(await sha256Hex(`${ip}:${primary}`));
  if (next) out.push(await sha256Hex(`${ip}:${next}`));
  return out;
}
export function anonKey(): string | undefined {
  return process.env["SUPABASE_ANON_KEY"] ?? process.env["SUPABASE_PUBLISHABLE_KEY"];
}

/** Verifies the caller's own sign-in and that their active role is one of `allowed`. */
export async function authenticateStaff(
  request: Request,
  allowed: readonly StaffRole[],
): Promise<StaffAuth> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_ANON_KEY"] ?? process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return { ok: false, response: jsonError(500, "Server configuration error") };
  const token = bearerToken(request);
  if (!token || token.split(".").length !== 3)
    return { ok: false, response: jsonError(401, "Sign in required") };
  const supabase = createClient<Database>(url, key, {
    global: {
      headers: { Authorization: `Bearer ${token}` },
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.getClaims(token);
  const userId = data?.claims?.sub;
  if (error || !userId) return { ok: false, response: jsonError(401, "Sign in required") };
  const { data: role, error: roleError } = await supabase.rpc("current_user_role");
  if (roleError || !role || !allowed.includes(role))
    return { ok: false, response: jsonError(403, "Not allowed") };
  return { ok: true, userId, role, supabase };
}

/** Server-to-server callers present the service key; a signed-in user's token is never enough. */
export async function serviceRoleCaller(request: Request): Promise<Response | null> {
  const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!secret) return jsonError(500, "Server configuration error");
  const presented = bearerToken(request) ?? request.headers.get("apikey");
  if (!presented) return jsonError(401, "Credentials required");
  const [a, b] = await Promise.all([sha256Hex(presented), sha256Hex(secret)]);
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0 ? null : jsonError(403, "Service credentials required");
}
