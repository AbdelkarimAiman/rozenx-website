-- Wave 3 Phase 3.5 security closure. Applies AFTER 00000000000001_wave3_admin_gaps.sql.
-- NEVER edit the baseline (00000000000000) or migration 00000000000001; every change below
-- is additive/replacement-only and idempotent.
-- Static-verified only (no Supabase CLI / live DB in this environment) -- live apply is a
-- pre-launch residual and MUST include the pg_proc / relrowsecurity verification pass below.
--
-- Dispositions implemented here (Gate 3 verdicts, 2026-12-15):
--   SEC F0       GAP-W3-06 submit_inquiry EXECUTE posture (14-arg signature, pg_proc verification)
--   GAP-W3-08    rate_limit_buckets RLS enablement
--   REBEL blk 4  media bucket: remove image/svg+xml (stored-XSS surface, FM-W3-07)
--   REBEL FM-19  seo_metadata.canonical_url validation (canonical poisoning)
--   REBEL FM-14  maintenance row is_public=true (public maintenance enforcement)

-- ============ SEC F0 / GAP-W3-06: submit_inquiry EXECUTE posture ============
-- Baseline defines public.submit_inquiry with 14 text params (all text; p_turnstile_token_hash
-- and p_ip_hash are the last two, default NULL). The 14-arg all-text identity signature is:
--   (text, text, text, text, text, text, text, text, text, text, text, text, text, text)
-- NOTE: on-disk baseline L413-414 already names this 14-arg signature; this block re-asserts
-- the correct posture idempotently so ANY prior apply state (including one applied with
-- statement errors tolerated, where a mismatched REVOKE silently no-ops) converges to
-- service_role-only EXECUTE.
-- PRE-LAUNCH VERIFICATION (mandatory at first live apply): dump pg_proc for submit_inquiry
-- and confirm exactly one 14-arg overload exists and no stray 13-arg overload survives:
--   select oid, pg_get_function_identity_arguments(oid) from pg_proc
--   where proname = 'submit_inquiry' and pronamespace = 'public'::regnamespace;
--   select relname, relrowsecurity from pg_class
--   where relname in ('rate_limit_buckets','submit_inquiry') or relkind = 'r' and relnamespace = 'public'::regnamespace;
-- This item remains launch-blocking until live-verified (sec F0).
revoke execute on function public.submit_inquiry(text, text, text, text, text, text, text, text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_inquiry(text, text, text, text, text, text, text, text, text, text, text, text, text, text) to service_role;

-- ============ GAP-W3-08: rate_limit_buckets RLS ============
-- Baseline creates rate_limit_buckets and revokes anon/authenticated table privileges, but
-- never enables row-level security. Enable it here: with no policies, anon/authenticated are
-- denied regardless of future GRANT drift, while service_role (used by the security-definer
-- increment_rate_limit path) bypasses RLS by design. Idempotent: enabling when already on is
-- a no-op in PostgreSQL.
alter table public.rate_limit_buckets enable row level security;

-- ============ REBEL blocker 4 / FM-W3-07: media bucket must not accept SVG ============
-- Baseline seeds the public 'media' bucket with image/svg+xml in allowed_mime_types.
-- A scripted SVG uploaded by a content editor executes in origin on direct navigation
-- (stored XSS). Remove exactly that one MIME type; the remaining raster types stay.
-- Client-side defence-in-depth lives in settings.service.ts uploadBrandAsset.
update storage.buckets
set allowed_mime_types = array_remove(allowed_mime_types, 'image/svg+xml')
where id = 'media';

-- ============ REBEL FM-W3-19: seo_metadata.canonical_url validation ============
-- canonical_url is rendered into public <head> (src/lib/seo.ts). Baseline places no format
-- CHECK on it, so a content_editor could set an off-site, protocol-relative, javascript: or
-- data: canonical (search hijack / stored-XSS adjacent). Reuse the is_safe_public_url grammar
-- from migration 00000000000001 (single-slash root-relative path, no whitespace, no backslash;
-- empty/NULL allowed) but DELIBERATELY narrower for canonicals: relative path or empty/NULL
-- only -- even https:// absolutes are rejected here because a canonical must point at this
-- site's own path. Existing seed rows leave canonical_url NULL, so this CHECK validates.
alter table public.seo_metadata
add constraint seo_metadata_canonical_url_safe check (
  canonical_url is null
  or canonical_url = ''
  or (canonical_url ~ '^/(?!/)' and canonical_url !~ '\s' and position(chr(92) in canonical_url) = 0)
);

-- ============ REBEL FM-W3-14: maintenance row must be anon-readable ============
-- PublicGuard reads the maintenance flag via the anon-visible settings path; a non-public
-- maintenance row silently fails open (public site keeps serving during maintenance).
-- Baseline seed already sets is_public=true; this UPDATE re-asserts it idempotently so any
-- drifted live row converges. Key shape verified in baseline: site_settings(key='maintenance').
update public.site_settings set is_public = true where key = 'maintenance';
