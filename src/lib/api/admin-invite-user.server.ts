import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  authenticateStaff,
  corsHeaders,
  ipHash,
  jsonError,
  jsonResponse,
  readJson,
} from "./http.server";

// A super admin can never be created by invitation (by design, server-side).
// The invite dialog therefore offers only content_editor/lead_manager/viewer.
// Existing users' role-change select MAY offer super_admin (RLS+guard permit a super_admin actor).
const schema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1)
    .max(254)
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/),
  full_name: z.string().trim().min(1).max(200),
  role: z.enum(["content_editor", "lead_manager", "viewer"]),
  redirectTo: z.string().url().optional(),
});

const withCors = (request: Request, response: Response): Response =>
  new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: { ...Object.fromEntries(response.headers.entries()), ...corsHeaders(request) },
  });

export async function handleAdminInviteUser(request: Request): Promise<Response> {
  if (request.method === "OPTIONS")
    return new Response(null, { status: 204, headers: corsHeaders(request) });
  const cors = corsHeaders(request);
  const auth = await authenticateStaff(request, ["super_admin"]);
  if (!auth.ok) return withCors(request, auth.response);
  const read = await readJson(request);
  if (!read.ok) return withCors(request, read.response);
  const parsed = schema.safeParse(read.body);
  if (!parsed.success) return jsonError(400, "Invalid invitation", cors);
  const { email, role, full_name, redirectTo } = parsed.data;
  const fullName = full_name || null;

  const allowedOrigins = (process.env["ALLOWED_ORIGINS"] ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const origin = new URL(request.url).origin;
  const resolvedRedirect = redirectTo ?? `${origin}/admin/login`;
  if (!allowedOrigins.includes(new URL(resolvedRedirect).origin))
    return jsonError(400, "Invalid redirect target", cors);

  const existing = await supabaseAdmin
    .from("profiles")
    .select("id, is_active")
    .eq("email", email)
    .maybeSingle();
  if (existing.error) {
    console.error("[admin-invite-user] lookup", existing.error.message);
    return jsonError(500, "Could not check existing staff", cors);
  }
  // One generic conflict message for BOTH active and suspended duplicates (REBEL blocker 2 /
  // FM-W3-18): distinct wording would leak account state to anyone reaching this path.
  if (existing.data) return jsonError(409, "An account with this email already exists", cors);

  const invite = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
    redirectTo: resolvedRedirect,
  });
  if (invite.error || !invite.data.user) {
    if (invite.error?.code === "email_exists" || invite.error?.status === 422)
      return jsonError(409, "An account with this email already exists", cors);
    console.error("[admin-invite-user] invite", invite.error?.message);
    return jsonError(502, "The invitation email could not be sent", cors);
  }
  const userId = invite.data.user.id;
  const profile = await supabaseAdmin
    .from("profiles")
    .insert({ id: userId, email, full_name: fullName, role, invited_by: auth.userId });
  if (profile.error) {
    await supabaseAdmin.auth.admin.deleteUser(userId); // do not leave an account without a staff profile
    console.error("[admin-invite-user] profile", profile.error.message);
    return jsonError(
      profile.error.code === "23505" ? 409 : 500,
      "Could not create the staff profile",
      cors,
    );
  }
  // Audit is fail-closed (REBEL blocker 1 / FM-W3-04): a 201 must never be returned without
  // its user.invite audit row. On audit failure we roll back (delete profile, then the auth
  // user -- same cleanup order as the profile-error branch above) and return 500 so the caller
  // can retry; a retry then finds no duplicate because the rollback removed both rows.
  // Trade-off (sec-accepted, recorded): if rollback itself fails, a staff account may exist
  // without an audit row -- that residual is loud (error log + 500), never a silent 201.
  const audit = await supabaseAdmin.from("audit_logs").insert({
    actor_id: auth.userId,
    action: "user.invite",
    target_table: "profiles",
    target_id: userId,
    diff: { email, role },
    ip_hash: await ipHash(request),
  });
  if (audit.error) {
    const delProfile = await supabaseAdmin.from("profiles").delete().eq("id", userId);
    if (delProfile.error)
      console.error("[admin-invite-user] audit-rollback profile", delProfile.error.message);
    const delUser = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (delUser.error)
      console.error("[admin-invite-user] audit-rollback user", delUser.error.message);
    console.error("[admin-invite-user] audit", audit.error.message);
    return jsonError(500, "Could not record the invitation audit entry", cors);
  }
  return jsonResponse(201, { user_id: userId, email, role, invite_sent: true }, cors);
}
