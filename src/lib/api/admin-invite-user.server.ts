import { z } from 'zod';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { authenticateStaff, ipHash, jsonError, jsonResponse, readJson } from './http.server';

// A super admin can never be created by invitation.
const schema = z.object({
  email: z.string().trim().toLowerCase().max(320).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/),
  full_name: z.string().trim().max(200).optional(),
  role: z.enum(['content_editor', 'lead_manager', 'viewer']),
});

export async function handleAdminInviteUser(request: Request): Promise<Response> {
  const auth = await authenticateStaff(request, ['super_admin']);
  if (!auth.ok) return auth.response;
  const read = await readJson(request);
  if (!read.ok) return read.response;
  const parsed = schema.safeParse(read.body);
  if (!parsed.success) return jsonError(400, 'Invalid invitation');
  const { email, role } = parsed.data;
  const fullName = parsed.data.full_name || null;

  const existing = await supabaseAdmin.from('profiles').select('id, is_active').eq('email', email).maybeSingle();
  if (existing.error) { console.error('[admin-invite-user] lookup', existing.error.message); return jsonError(500, 'Could not check existing staff'); }
  if (existing.data) return jsonError(409, existing.data.is_active ? 'This email already belongs to an active staff member' : 'This email belongs to a suspended staff member');

  const invite = await supabaseAdmin.auth.admin.inviteUserByEmail(email, { redirectTo: `${new URL(request.url).origin}/admin/login` });
  if (invite.error || !invite.data.user) {
    if (invite.error?.code === 'email_exists' || invite.error?.status === 422) return jsonError(409, 'An account with this email already exists');
    console.error('[admin-invite-user] invite', invite.error?.message);
    return jsonError(502, 'The invitation email could not be sent');
  }
  const userId = invite.data.user.id;
  const profile = await supabaseAdmin.from('profiles').insert({ id: userId, email, full_name: fullName, role, invited_by: auth.userId });
  if (profile.error) {
    await supabaseAdmin.auth.admin.deleteUser(userId); // do not leave an account without a staff profile
    console.error('[admin-invite-user] profile', profile.error.message);
    return jsonError(profile.error.code === '23505' ? 409 : 500, 'Could not create the staff profile');
  }
  const audit = await supabaseAdmin.from('audit_logs').insert({
    actor_id: auth.userId, action: 'user.invite', target_table: 'profiles', target_id: userId,
    diff: { email, role }, ip_hash: await ipHash(request),
  });
  if (audit.error) console.error('[admin-invite-user] audit', audit.error.message);
  return jsonResponse(201, { id: userId, email, role });
}
