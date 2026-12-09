import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { inquirySubmissionSchema, uploadRequestSchema, safeAttachmentName, type InquirySubmission } from '@/lib/inquiry-schema';
import { SUBMISSIONS_PER_EMAIL, SUBMISSIONS_PER_VISITOR, SUBMISSION_WINDOW_MS, rateLimitHeaders } from '@/lib/submission-limit';
import { clientIp, ipHash, isRecord, jsonError, jsonResponse, readJson, sha256Hex } from './http.server';

const rateLimitResponse = (limit: number, resetAt: number, now: number) => jsonError(429, 'Too many submissions. Please try again later.', rateLimitHeaders(limit, resetAt, now));

const BUCKET = 'attachments';
const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

// Shape A: hand out a one-time upload link into attachments/pending/.
async function requestUploadUrl(body: unknown): Promise<Response> {
  const parsed = uploadRequestSchema.safeParse(body);
  if (!parsed.success) return jsonError(400, 'Invalid attachment: allowed types are PDF, PNG, JPEG, WebP and ZIP, up to 10 MB');
  const key = `pending/${crypto.randomUUID()}/${safeAttachmentName(parsed.data.filename)}`;
  const { data, error } = await supabaseAdmin.storage.from(BUCKET).createSignedUploadUrl(key);
  if (error || !data) { console.error('[contact-form-submit] upload url', error?.message); return jsonError(500, 'Could not prepare the upload'); }
  return jsonResponse(200, { attachment_key: key, upload_url: data.signedUrl, token: data.token });
}

async function verifyTurnstile(secret: string, token: string, ip: string | null): Promise<boolean> {
  const form = new URLSearchParams({ secret, response: token });
  if (ip) form.set('remoteip', ip);
  try {
    const response = await fetch(TURNSTILE_VERIFY_URL, { method: 'POST', body: form });
    const result: unknown = await response.json();
    return isRecord(result) && result['success'] === true;
  } catch (error) {
    console.error('[contact-form-submit] turnstile', error);
    return false; // fail closed
  }
}

async function attachmentExists(key: string): Promise<boolean> {
  const slash = key.lastIndexOf('/');
  const { data, error } = await supabaseAdmin.storage.from(BUCKET).list(key.slice(0, slash), { search: key.slice(slash + 1), limit: 5 });
  return !error && (data ?? []).some(object => object.name === key.slice(slash + 1));
}

function rpcArgs(input: InquirySubmission, tokenHash: string, ip: string | null) {
  const optional = {
    p_phone: input.phone, p_company: input.company, p_project_type: input.project_type,
    p_solution_interest: input.solution_interest, p_budget_range: input.budget_range, p_timeline: input.timeline,
    p_source_locale: input.source_locale, p_referral_source: input.referral_source, p_ip_hash: ip ?? undefined,
  };
  const present = Object.fromEntries(Object.entries(optional).filter(([, value]) => value !== undefined && value !== '')) as Record<keyof typeof optional, string>;
  return { p_full_name: input.full_name, p_email: input.email, p_message: input.message, p_turnstile_token_hash: tokenHash, ...present };
}

// Simple, owner-approved limit: counts stored inquiries in the last hour. It slows casual spam;
// it is not a defence against a determined attack (the platform has no request limiter).
async function submissionLimit(ip: string | null, email: string): Promise<Response | null> {
  const since = new Date(Date.now() - SUBMISSION_WINDOW_MS).toISOString();
  const recent = (column: 'ip_hash' | 'email', value: string, limit: number) => {
    const query = supabaseAdmin.from('inquiries').select('created_at').gte('created_at', since).order('created_at', { ascending: true }).limit(limit);
    return column === 'email' ? query.ilike('email', value.replace(/[\\%_]/g, match => `\\${match}`)) : query.eq('ip_hash', value);
  };
  const checks: Array<{ limit: number; run: ReturnType<typeof recent> }> = [{ limit: SUBMISSIONS_PER_EMAIL, run: recent('email', email, SUBMISSIONS_PER_EMAIL) }];
  if (ip) checks.push({ limit: SUBMISSIONS_PER_VISITOR, run: recent('ip_hash', ip, SUBMISSIONS_PER_VISITOR) });
  for (const check of checks) {
    const { data, error } = await check.run;
    if (error) { console.error('[contact-form-submit] limit', error.message); return jsonError(500, 'Could not check the submission limit'); }
    const oldest = data[0];
    if (data.length >= check.limit && oldest) {
      const resetAt = new Date(oldest.created_at).getTime() + SUBMISSION_WINDOW_MS;
      return rateLimitResponse(check.limit, resetAt, Date.now());
    }
  }
  return null;
}

// Shape B: the inquiry itself.
export async function handleContactFormSubmit(request: Request): Promise<Response> {
  const read = await readJson(request);
  if (!read.ok) return read.response;
  const body = read.body;
  if (isRecord(body) && body['action'] === 'request-upload-url') return requestUploadUrl(body);
  // Bots that fill the hidden field get a fake success and nothing is stored.
  if (isRecord(body) && typeof body['honeypot'] === 'string' && body['honeypot'].trim() !== '') return jsonResponse(200, { ok: true });

  const parsed = inquirySubmissionSchema.safeParse(body);
  if (!parsed.success) return jsonResponse(400, { error: 'Invalid submission', fields: [...new Set(parsed.error.issues.map(issue => String(issue.path[0] ?? '')))] });
  const input = parsed.data;

  const secret = process.env['TURNSTILE_SECRET_KEY'];
  if (!secret) return jsonError(503, 'Secure submission is not configured yet');
  if (!(await verifyTurnstile(secret, input.turnstile_token, clientIp(request)))) return jsonError(403, 'Verification failed');

  const ip = await ipHash(request);
  const limited = await submissionLimit(ip, input.email);
  if (limited) return limited;

  if (input.attachment_key && !(await attachmentExists(input.attachment_key))) return jsonError(400, 'Attachment not found');

  const tokenHash = await sha256Hex(input.turnstile_token);
  const created = await supabaseAdmin.rpc('submit_inquiry', rpcArgs(input, tokenHash, ip));
  if (created.error || !created.data) {
    if (created.error?.code === '23505') return jsonError(409, 'This verification was already used');
    if (created.error?.code === '23514') return jsonError(400, 'Invalid submission');
    console.error('[contact-form-submit] submit', created.error?.code, created.error?.message);
    return jsonError(500, 'Could not save the inquiry');
  }
  const inquiryId = created.data;

  if (input.attachment_key) {
    const finalKey = `${inquiryId}/${input.attachment_key.slice(input.attachment_key.lastIndexOf('/') + 1)}`;
    const moved = await supabaseAdmin.storage.from(BUCKET).move(input.attachment_key, finalKey);
    if (moved.error) console.error('[contact-form-submit] move', moved.error.message);
    const linked = await supabaseAdmin.from('inquiries').update({ attachment_url: moved.error ? input.attachment_key : finalKey }).eq('id', inquiryId);
    if (linked.error) console.error('[contact-form-submit] link', linked.error.message);
  }

  const base = { page_path: '/', locale: input.source_locale ?? null };
  const events = await supabaseAdmin.from('analytics_events').insert([
    { ...base, event_name: 'contact_flow_submit', properties: { has_attachment: Boolean(input.attachment_key) } },
    { ...base, event_name: 'inquiry_created', properties: { project_type: input.project_type ?? null } },
    ...(input.referral_source ? [{ ...base, event_name: 'referral_recorded', properties: { referral_source: input.referral_source } }] : []),
  ]);
  if (events.error) console.error('[contact-form-submit] analytics', events.error.message);

  // Owner notification email: not built — waits on the notification address, see roadmap.md.
  return jsonResponse(202, { ok: true });
}
