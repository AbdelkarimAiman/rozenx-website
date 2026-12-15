-- Wave 3 (M13) admin gaps migration. Applies AFTER 00000000000000_wave1_baseline.sql.
-- NEVER edit the baseline; every change below is additive/replacement-only.
-- Static-verified only (no Supabase CLI / live DB in this environment) -- live apply is a pre-launch residual.
--
-- GAP-C (comment only, no code change): guard_profile_privilege branch (a) is skipped when
-- auth.uid() is NULL, so service_role writes bypass the role-change check BY DESIGN (baseline:75).
-- Wave 3 must never use the supabaseAdmin service-role client to mutate profiles role/is_active;
-- such writes must run as the caller JWT so RLS + trg_guard_profile apply. Recorded residual for sec Gate 3.
--
-- Skipped pending explicit sec-lead ruling (NOT implemented here, see eng.md completion note):
--   G4  lead_manager-scoped audit_logs SELECT on inquiries -- sec.md Gate 1 matrix/threat-8 keeps
--       audit_logs super_admin-only; no endorsement found, so no policy added.
--   G8  content DELETE for content_editor -- sec.md Gate 1 matrix keeps content DELETE super_admin-only;
--       no endorsement found, so baseline delete policies are untouched.

-- ============ G6: profiles.avatar_url (nullable; avatars bucket exists in baseline) ============
alter table public.profiles add column if not exists avatar_url text;

-- ============ GAP-B: last-super-admin guard on DELETE (UPDATE branch retained verbatim) ============
-- Baseline trg_guard_profile is BEFORE UPDATE only, so a super_admin could DELETE the sole active
-- super_admin profile (including themselves) with no last-super/self check. This replacement adds a
-- DELETE branch plus a transaction advisory lock so two concurrent demote/suspend/delete transactions
-- cannot both pass the "another active super_admin exists" EXISTS check under READ COMMITTED.
create or replace function public.guard_profile_privilege() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if tg_op = 'DELETE' then
    perform pg_advisory_xact_lock(hashtext('rozenx_last_super_admin_guard'));
    if v_uid is not null and old.id = v_uid then
      raise exception 'You cannot delete yourself' using errcode = '42501';
    end if;
    if old.role = 'super_admin' and old.is_active
       and not exists (select 1 from public.profiles p where p.role = 'super_admin' and p.is_active and p.id <> old.id) then
      raise exception 'The only active super admin cannot be deleted' using errcode = '42501';
    end if;
    return old;
  end if;
  if (new.role is distinct from old.role or new.is_active is distinct from old.is_active or new.invited_by is distinct from old.invited_by or new.email is distinct from old.email or new.id is distinct from old.id) and v_uid is not null then
    if public.current_user_role() is distinct from 'super_admin'::public.role then
      raise exception 'Only a super admin can change role, status, inviter or email' using errcode = '42501';
    end if;
    if old.id = v_uid and (new.role is distinct from old.role or new.is_active = false) then
      raise exception 'You cannot demote or suspend yourself' using errcode = '42501';
    end if;
  end if;
  if old.role = 'super_admin' and old.is_active and (new.role <> 'super_admin' or new.is_active = false) then
    perform pg_advisory_xact_lock(hashtext('rozenx_last_super_admin_guard'));
    if not exists (select 1 from public.profiles p where p.role = 'super_admin' and p.is_active and p.id <> old.id) then
      raise exception 'The only active super admin cannot be demoted or suspended' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.guard_profile_privilege() from public, anon, authenticated;
drop trigger if exists trg_guard_profile on public.profiles;
create trigger trg_guard_profile before update or delete on public.profiles
  for each row execute function public.guard_profile_privilege();

-- ============ G3 / GAP-W3-03: audit INSERT branch for content tables ============
-- Baseline trg_audit_cms_write fires BEFORE UPDATE OR DELETE only, so direct INSERTs (creates)
-- write no audit_logs row. Replacement adds an INSERT branch (old is NULL-safe: v_old = '{}')
-- and re-attaches the trigger as BEFORE INSERT OR UPDATE OR DELETE on the same 8 tables.
-- Action vocabulary: 'content.create' is NOT in the locked AUDIT_ACTIONS list
-- (src/lib/audit-actions.ts); it is emitted here for creates and flagged for Gate 3
-- blueprint/sec disposition -- creates must not be mislabelled 'content.update'.
create or replace function public.audit_cms_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_old jsonb := '{}'::jsonb; v_new jsonb; v_diff jsonb; v_action text;
begin
  if coalesce(current_setting('rozenx.skip_audit', true), '') = '1' then
    if tg_op = 'DELETE' then return old; end if; return new;
  end if;
  if tg_op = 'INSERT' then
    v_new := to_jsonb(new);
    select coalesce(jsonb_object_agg(k, jsonb_build_object('old', null, 'new', v_new -> k)), '{}'::jsonb)
      into v_diff from jsonb_object_keys(v_new) as k
      where k <> 'updated_at';
    v_action := case when tg_table_name = 'site_settings' then 'settings.update'
      else 'content.create' end;
  elsif tg_op = 'DELETE' then
    v_old := to_jsonb(old);
    v_action := 'content.delete'; v_diff := jsonb_build_object('deleted', v_old);
  else
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    select coalesce(jsonb_object_agg(k, jsonb_build_object('old', v_old -> k, 'new', v_new -> k)), '{}'::jsonb)
      into v_diff from jsonb_object_keys(v_new) as k
      where k <> 'updated_at' and (v_old -> k) is distinct from (v_new -> k);
    v_action := case when tg_table_name = 'site_settings' then 'settings.update'
      when (v_old ->> 'is_published') = 'false' and (v_new ->> 'is_published') = 'true' then 'content.publish'
      else 'content.update' end;
  end if;
  insert into public.audit_logs (actor_id, action, target_table, target_id, diff)
  values (auth.uid(), v_action, tg_table_name, coalesce(v_old ->> 'id', v_new ->> 'id'), v_diff);
  if tg_op = 'DELETE' then return old; end if; return new;
end $$;
revoke execute on function public.audit_cms_write() from public, anon, authenticated;
do $$
declare t text;
begin
  foreach t in array array['services','solutions','process_steps','portfolio_items','faqs','nav_links','seo_metadata','site_settings'] loop
    execute format('drop trigger if exists trg_audit_cms_write on public.%I', t);
    execute format('create trigger trg_audit_cms_write before insert or update or delete on public.%I for each row execute function public.audit_cms_write()', t);
  end loop;
end $$;

-- ============ G3 (cont.): profiles privilege-change audit trigger ============
-- Emits the existing locked vocabulary user.role_change / user.suspend / user.reactivate
-- (src/lib/audit-actions.ts:11-13) with a {from,to} diff limited to role/is_active.
-- AFTER UPDATE so trg_guard_profile (BEFORE) has already passed; no-op updates emit nothing.
create or replace function public.audit_profile_privilege() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_diff jsonb := '{}'::jsonb; v_action text;
begin
  if coalesce(current_setting('rozenx.skip_audit', true), '') = '1' then
    return new;
  end if;
  if old.role is distinct from new.role then
    v_diff := v_diff || jsonb_build_object('role', jsonb_build_object('from', old.role, 'to', new.role));
  end if;
  if old.is_active is distinct from new.is_active then
    v_diff := v_diff || jsonb_build_object('is_active', jsonb_build_object('from', old.is_active, 'to', new.is_active));
  end if;
  if v_diff = '{}'::jsonb then
    return new;
  end if;
  v_action := case
    when old.role is distinct from new.role then 'user.role_change'
    when old.is_active = true and new.is_active = false then 'user.suspend'
    else 'user.reactivate' end;
  insert into public.audit_logs (actor_id, action, target_table, target_id, diff)
  values (auth.uid(), v_action, 'profiles', old.id::text, v_diff);
  return new;
end $$;
revoke execute on function public.audit_profile_privilege() from public, anon, authenticated;
drop trigger if exists trg_audit_profile_privilege on public.profiles;
create trigger trg_audit_profile_privilege after update on public.profiles
  for each row execute function public.audit_profile_privilege();

-- ============ G2: get_dashboard_metrics(p_days) with legacy keys + daily_trend ============
-- Baseline get_dashboard_metrics() takes no args and returns fixed 7/30-day aggregates only.
-- Replacement keeps every legacy key byte-for-byte, validates p_days in (7,30,90), retains the
-- super_admin/lead_manager/viewer 42501 guard, and adds range-scoped keys + a daily_trend series
-- (page_view analytics events vs inquiries per day). The no-arg overload is dropped so PostgREST
-- has exactly one signature; the default keeps legacy p_days-less callers working (30 days).
drop function if exists public.get_dashboard_metrics();
create or replace function public.get_dashboard_metrics(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_result jsonb; v_days int := coalesce(p_days, 30);
begin
  if not public.has_any_role(array['super_admin','lead_manager','viewer']::public.role[]) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if v_days not in (7, 30, 90) then raise exception 'p_days must be one of 7, 30, 90' using errcode = '23514'; end if;
  v_result := jsonb_build_object(
    'inquiries_total', (select count(*) from public.inquiries),
    'inquiries_last_7_days', (select count(*) from public.inquiries where created_at > now() - interval '7 days'),
    'inquiries_last_30_days', (select count(*) from public.inquiries where created_at > now() - interval '30 days'),
    'inquiries_by_status', (select coalesce(jsonb_object_agg(s.status, s.c), '{}'::jsonb) from (select status::text as status, count(*) as c from public.inquiries group by status) s),
    'events_last_30_days', (select coalesce(jsonb_object_agg(e.event_name, e.c), '{}'::jsonb) from (select event_name, count(*) as c from public.analytics_events where created_at > now() - interval '30 days' group by event_name) e),
    'by_project_type', (select coalesce(jsonb_object_agg(p.project_type, p.c), '{}'::jsonb) from (select project_type, count(*) as c from public.inquiries group by project_type) p),
    'by_solution_interest', (select coalesce(jsonb_object_agg(si.solution_interest, si.c), '{}'::jsonb) from (select solution_interest, count(*) as c from public.inquiries group by solution_interest) si),
    'analytics_by_locale', (select coalesce(jsonb_object_agg(l.locale, l.c), '{}'::jsonb) from (select locale, count(*) as c from public.analytics_events where created_at > now() - interval '30 days' group by locale) l),
    'analytics_by_theme', (select coalesce(jsonb_object_agg(t.theme, t.c), '{}'::jsonb) from (select theme, count(*) as c from public.analytics_events where created_at > now() - interval '30 days' group by theme) t),
    'unique_sessions_30d', (select count(distinct session_id) from public.analytics_events where created_at > now() - interval '30 days'),
    'published', jsonb_build_object('services', (select count(*) from public.services where is_published), 'solutions', (select count(*) from public.solutions where is_published), 'portfolio_items', (select count(*) from public.portfolio_items where is_published), 'faqs', (select count(*) from public.faqs where is_published)),
    'generated_at', now()
  );
  v_result := v_result || jsonb_build_object(
    'range_days', v_days,
    'inquiries_last_' || v_days || '_days', (select count(*) from public.inquiries where created_at > now() - (v_days::text || ' days')::interval),
    'events_last_' || v_days || '_days', (select coalesce(jsonb_object_agg(e.event_name, e.c), '{}'::jsonb) from (select event_name, count(*) as c from public.analytics_events where created_at > now() - (v_days::text || ' days')::interval group by event_name) e),
    'unique_sessions_range', (select count(distinct session_id) from public.analytics_events where created_at > now() - (v_days::text || ' days')::interval),
    'daily_trend', (select coalesce(jsonb_agg(d.row_json order by d.day), '[]'::jsonb) from (
      select gs.day, jsonb_build_object(
        'date', to_char(gs.day, 'YYYY-MM-DD'),
        'page_views', (select count(*) from public.analytics_events ev where ev.event_name = 'page_view' and ev.created_at >= gs.day and ev.created_at < gs.day + interval '1 day'),
        'inquiries', (select count(*) from public.inquiries iq where iq.created_at >= gs.day and iq.created_at < gs.day + interval '1 day')
      ) as row_json
      from generate_series(date_trunc('day', now()) - (v_days - 1) * interval '1 day', date_trunc('day', now()), interval '1 day') as gs(day)
    ) d)
  );
  return v_result;
end $$;
revoke execute on function public.get_dashboard_metrics(int) from public, anon, authenticated;
grant execute on function public.get_dashboard_metrics(int) to authenticated;

-- ============ GAP-W3-01 / GAP-W3-02 / GAP-D: URL/href scheme validation ============
-- Baseline site_settings enforces only the exact-keys CHECK; JSON URL fields accept
-- javascript:/data:/http:// values. A BEFORE INSERT/UPDATE trigger validates the URL-typed
-- fields per key (exact-keys CHECK untouched). nav_links.href CHECK allows '/%' (so '//evil'
-- protocol-relative passes) plus http:// and mailto: -- replaced below with a strict check.
-- Grammar for link fields: empty, or root-relative single-slash path, or https:// URL.
-- Image fields additionally allow a bare storage-object path (hero.image_url seed is
-- 'hero/rozenx-studio.webp', G9 path debt) because rejecting it would freeze hero edits;
-- paths with a scheme (':') or leading '/' handled by the link grammar never match the path branch.
create or replace function public.is_safe_public_url(p_value text) returns boolean
language plpgsql immutable set search_path = public as $$
begin
  if p_value is null or p_value = '' then return true; end if;
  if p_value ~ '\s' or position(chr(92) in p_value) > 0 then return false; end if;
  return p_value ~ '^/(?!/)' or p_value ~ '^https://[^\s]+$';
end $$;
revoke execute on function public.is_safe_public_url(text) from public, anon, authenticated;

create or replace function public.is_safe_image_ref(p_value text) returns boolean
language sql immutable set search_path = public as $$
  select public.is_safe_public_url(p_value) or coalesce(p_value ~ '^[^/\s:]+(/[^/\s:]+)*$', false)
$$;
revoke execute on function public.is_safe_image_ref(text) from public, anon, authenticated;

create or replace function public.validate_site_settings_urls() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.key = 'hero' then
    if not public.is_safe_public_url(new.value ->> 'cta_primary_href')
       or not public.is_safe_public_url(new.value ->> 'cta_secondary_href')
       or not public.is_safe_image_ref(new.value ->> 'image_url') then
      raise exception 'Unsafe hero URL value' using errcode = '23514';
    end if;
  elsif new.key = 'contact_channels' then
    if not public.is_safe_public_url(new.value ->> 'whatsapp_url')
       or not public.is_safe_public_url(new.value ->> 'linkedin_url')
       or not public.is_safe_public_url(new.value ->> 'x_url')
       or not public.is_safe_public_url(new.value ->> 'calendly_url')
       or ((new.value ->> 'official_email') is not null and (new.value ->> 'official_email') <> ''
           and (new.value ->> 'official_email') !~ '^[^@\s]+@[^@\s]+$') then
      raise exception 'Unsafe contact URL value' using errcode = '23514';
    end if;
  elsif new.key = 'brand_assets' then
    if not public.is_safe_image_ref(new.value ->> 'logo_light_url')
       or not public.is_safe_image_ref(new.value ->> 'logo_dark_url')
       or not public.is_safe_image_ref(new.value ->> 'favicon_url')
       or not public.is_safe_image_ref(new.value ->> 'og_default_image_url') then
      raise exception 'Unsafe brand asset URL value' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.validate_site_settings_urls() from public, anon, authenticated;
drop trigger if exists trg_validate_site_settings_urls on public.site_settings;
create trigger trg_validate_site_settings_urls before insert or update on public.site_settings
  for each row execute function public.validate_site_settings_urls();

-- GAP-W3-02: nav_links.href -- drop the baseline href CHECK (any constraint whose definition
-- references href) and add the strict single-slash-path-or-https check. Existing seed hrefs
-- ('/#services', '/privacy', ...) satisfy it.
do $$
declare r record;
begin
  for r in select conname from pg_constraint
    where conrelid = 'public.nav_links'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%href%' loop
    execute format('alter table public.nav_links drop constraint %I', r.conname);
  end loop;
end $$;
alter table public.nav_links add constraint nav_links_href_safe check (
  href = '' or ((href ~ '^/(?!/)' or href ~ '^https://[^\s]+$') and href !~ '\s' and position(chr(92) in href) = 0)
);
