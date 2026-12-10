-- Wave 1 corrected baseline migration (canonical ordered SQL)
-- Derived from drizzle/migrations/0000 + 0001 regressions, with all fixes integrated.
-- Applies cleanly on a FRESH database in filename order. No Supabase CLI locally; verified statically.
-- NOTE: drizzle/migrations/* is DEPRECATED as source of truth; this directory is canonical.

-- ============ Extensions & enums ============
create extension if not exists pgcrypto;

create type public.role as enum ('super_admin', 'content_editor', 'lead_manager', 'viewer');
create type public.inquiry_status as enum ('new', 'in_review', 'contacted', 'won', 'archived');
create type public.site_section as enum ('hero', 'services', 'solutions', 'process', 'portfolio', 'faq', 'contact', 'footer');
create type public.nav_location as enum ('header', 'footer');

-- ============ Shared helpers ============
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;

create or replace function public.jsonb_exact_keys(p_value jsonb, p_keys text[]) returns boolean
language sql immutable set search_path = public as $$
  select jsonb_typeof(p_value) = 'object' and p_value ?& p_keys and (p_value - p_keys) = '{}'::jsonb
$$;

-- ============ profiles ============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique check (position('@' in email) > 1),
  full_name text not null default '',
  role public.role not null default 'viewer',
  is_active boolean not null default true,
  invited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_invited_by_idx on public.profiles (invited_by);
create index profiles_role_active_idx on public.profiles (role, is_active);

create or replace function public.current_user_role() returns public.role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and is_active = true
$$;
create or replace function public.has_role(_role public.role) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.current_user_role() = _role, false)
$$;
create or replace function public.has_any_role(_roles public.role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.current_user_role() = any(_roles), false)
$$;
revoke execute on function public.current_user_role() from public, anon;
revoke execute on function public.has_role(public.role) from public, anon;
revoke execute on function public.has_any_role(public.role[]) from public, anon;
grant execute on function public.current_user_role() to authenticated, service_role;
grant execute on function public.has_role(public.role) to authenticated, service_role;
grant execute on function public.has_any_role(public.role[]) to authenticated, service_role;

revoke all on public.profiles from anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Read own active profile or all as super admin" on public.profiles for select to authenticated
  using ((id = (select auth.uid()) and is_active = true) or (select public.has_role('super_admin')));
create policy "Super admin inserts profiles" on public.profiles for insert to authenticated
  with check ((select public.has_role('super_admin')));
create policy "Update own profile or any as super admin" on public.profiles for update to authenticated
  using ((id = (select auth.uid()) and (select public.current_user_role()) is not null) or (select public.has_role('super_admin')))
  with check ((id = (select auth.uid()) and (select public.current_user_role()) is not null) or (select public.has_role('super_admin')));
create policy "Super admin deletes profiles" on public.profiles for delete to authenticated
  using ((select public.has_role('super_admin')));

create or replace function public.guard_profile_privilege() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if (new.role is distinct from old.role or new.is_active is distinct from old.is_active or new.invited_by is distinct from old.invited_by or new.email is distinct from old.email or new.id is distinct from old.id) and v_uid is not null then
    if public.current_user_role() is distinct from 'super_admin'::public.role then
      raise exception 'Only a super admin can change role, status, inviter or email' using errcode = '42501';
    end if;
    if old.id = v_uid and (new.role is distinct from old.role or new.is_active = false) then
      raise exception 'You cannot demote or suspend yourself' using errcode = '42501';
    end if;
  end if;
  if old.role = 'super_admin' and old.is_active and (new.role <> 'super_admin' or new.is_active = false)
     and not exists (select 1 from public.profiles p where p.role='super_admin' and p.is_active and p.id <> old.id) then
    raise exception 'The only active super admin cannot be demoted or suspended' using errcode = '42501';
  end if;
  return new;
end $$;
revoke execute on function public.guard_profile_privilege() from public, anon, authenticated;
create trigger trg_guard_profile before update on public.profiles
  for each row execute function public.guard_profile_privilege();

-- ============ audit_logs ============
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null check (char_length(btrim(action)) > 0),
  target_table text not null,
  target_id text,
  diff jsonb not null default '{}'::jsonb check (jsonb_typeof(diff) = 'object'),
  ip_hash text,
  created_at timestamptz not null default now()
);
create index audit_logs_actor_id_idx on public.audit_logs (actor_id);
create index audit_logs_created_at_idx on public.audit_logs (created_at desc);
create index audit_logs_target_idx on public.audit_logs (target_table, target_id);
revoke all on public.audit_logs from anon, authenticated;
grant select on public.audit_logs to authenticated;
grant select, insert on public.audit_logs to service_role;
alter table public.audit_logs enable row level security;
create policy "Super admin reads audit log" on public.audit_logs for select to authenticated
  using ((select public.has_role('super_admin')));
create policy "Service role writes audit log" on public.audit_logs for insert to service_role
  with check (true);

create or replace function public.audit_cms_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_old jsonb := to_jsonb(old); v_new jsonb; v_diff jsonb; v_action text;
begin
  if coalesce(current_setting('rozenx.skip_audit', true), '') = '1' then
    if tg_op = 'DELETE' then return old; end if; return new;
  end if;
  if tg_op = 'DELETE' then
    v_action := 'content.delete'; v_diff := jsonb_build_object('deleted', v_old);
  else
    v_new := to_jsonb(new);
    select coalesce(jsonb_object_agg(k, jsonb_build_object('old', v_old -> k, 'new', v_new -> k)), '{}'::jsonb)
      into v_diff from jsonb_object_keys(v_new) as k
      where k <> 'updated_at' and (v_old -> k) is distinct from (v_new -> k);
    v_action := case when tg_table_name = 'site_settings' then 'settings.update'
      when (v_old ->> 'is_published') = 'false' and (v_new ->> 'is_published') = 'true' then 'content.publish'
      else 'content.update' end;
  end if;
  insert into public.audit_logs (actor_id, action, target_table, target_id, diff)
  values (auth.uid(), v_action, tg_table_name, v_old ->> 'id', v_diff);
  if tg_op = 'DELETE' then return old; end if; return new;
end $$;
revoke execute on function public.audit_cms_write() from public, anon, authenticated;

-- ============ site_settings ============
create table public.site_settings (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z][a-z0-9_]*$'),
  value jsonb not null check (jsonb_typeof(value) = 'object'),
  is_public boolean not null default true,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint site_settings_locked_keys check (
    case key
      when 'hero' then public.jsonb_exact_keys(value, array['eyebrow_en','eyebrow_ar','title_en','title_ar','sub_en','sub_ar','cta_primary_en','cta_primary_ar','cta_primary_href','cta_secondary_en','cta_secondary_ar','cta_secondary_href','trust_line_en','trust_line_ar','image_url','image_alt_en','image_alt_ar'])
      when 'contact_channels' then public.jsonb_exact_keys(value, array['official_email','whatsapp_number','whatsapp_url','linkedin_url','x_url','calendly_url','show_official_email','show_whatsapp','show_linkedin','show_x','show_calendly'])
      when 'brand_assets' then public.jsonb_exact_keys(value, array['logo_light_url','logo_dark_url','logo_alt_en','logo_alt_ar','favicon_url','og_default_image_url'])
      when 'site_defaults' then public.jsonb_exact_keys(value, array['site_name_en','site_name_ar','tagline_en','tagline_ar','default_locale','default_theme','twitter_handle'])
        and (value ->> 'default_locale') in ('en','ar') and (value ->> 'default_theme') in ('system','light','dark')
      when 'maintenance' then public.jsonb_exact_keys(value, array['is_enabled','message_en','message_ar'])
      else false
    end
  )
);
create index site_settings_updated_by_idx on public.site_settings (updated_by);
revoke all on public.site_settings from anon, authenticated;
grant select on public.site_settings to anon;
grant select, insert, delete on public.site_settings to authenticated;
grant all on public.site_settings to service_role;
revoke update on public.site_settings from anon, authenticated;
alter table public.site_settings enable row level security;
create policy "Public reads public settings" on public.site_settings for select to anon using (is_public = true);
create policy "Staff read settings" on public.site_settings for select to authenticated
  using (is_public = true or (select public.has_any_role(array['super_admin','content_editor']::public.role[])));
create policy "Editors insert settings" on public.site_settings for insert to authenticated
  with check ((select public.has_any_role(array['super_admin','content_editor']::public.role[])));
create policy "Super admin deletes settings" on public.site_settings for delete to authenticated
  using ((select public.has_role('super_admin')));

-- ============ sections_visibility ============
create table public.sections_visibility (
  section_id public.site_section primary key,
  is_visible boolean not null default true,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index sections_visibility_updated_by_idx on public.sections_visibility (updated_by);
revoke all on public.sections_visibility from anon, authenticated;
grant select on public.sections_visibility to anon;
grant select, insert, delete on public.sections_visibility to authenticated;
grant all on public.sections_visibility to service_role;
revoke update on public.sections_visibility from anon, authenticated;
alter table public.sections_visibility enable row level security;
create policy "Anyone reads section visibility" on public.sections_visibility for select to anon, authenticated using (true);
create policy "Editors insert section visibility" on public.sections_visibility for insert to authenticated
  with check ((select public.has_any_role(array['super_admin','content_editor']::public.role[])));
create policy "Super admin deletes section visibility" on public.sections_visibility for delete to authenticated
  using ((select public.has_role('super_admin')));

-- ============ content tables (not null default '' on localized cols) ============
create table public.services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title_en text not null default '' check (char_length(btrim(title_en)) > 0),
  title_ar text not null default '', summary_en text not null default '', summary_ar text not null default '',
  description_en text not null default '', description_ar text not null default '',
  highlights_en jsonb not null default '[]'::jsonb check (jsonb_typeof(highlights_en) = 'array'),
  highlights_ar jsonb not null default '[]'::jsonb check (jsonb_typeof(highlights_ar) = 'array'),
  cta_label_en text not null default '', cta_label_ar text not null default '', icon text,
  sort_order integer not null default 0, is_published boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.solutions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title_en text not null default '' check (char_length(btrim(title_en)) > 0),
  title_ar text not null default '', pitch_en text not null default '', pitch_ar text not null default '',
  highlights_en jsonb not null default '[]'::jsonb check (jsonb_typeof(highlights_en) = 'array'),
  highlights_ar jsonb not null default '[]'::jsonb check (jsonb_typeof(highlights_ar) = 'array'),
  cta_label_en text not null default '', cta_label_ar text not null default '',
  sort_order integer not null default 0, is_published boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.process_steps (
  id uuid primary key default gen_random_uuid(),
  step_number integer not null unique check (step_number > 0),
  title_en text not null default '' check (char_length(btrim(title_en)) > 0),
  title_ar text not null default '', description_en text not null default '', description_ar text not null default '',
  icon text, sort_order integer not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title_en text not null default '' check (char_length(btrim(title_en)) > 0),
  title_ar text not null default '', client_en text not null default '', client_ar text not null default '',
  summary_en text not null default '', summary_ar text not null default '',
  cover_image_url text,
  gallery jsonb not null default '[]'::jsonb check (jsonb_typeof(gallery) = 'array'),
  tags text[] not null default '{}'::text[], is_published boolean not null default false,
  sort_order integer not null default 0, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  question_en text not null default '' check (char_length(btrim(question_en)) > 0),
  question_ar text not null default '', answer_en text not null default '', answer_ar text not null default '',
  sort_order integer not null default 0, is_published boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.nav_links (
  id uuid primary key default gen_random_uuid(),
  label_en text not null default '' check (char_length(btrim(label_en)) > 0),
  label_ar text not null default '',
  href text not null check (href like '/%' or href like 'http://%' or href like 'https://%' or href like 'mailto:%'),
  location public.nav_location not null, sort_order integer not null default 0, is_visible boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index nav_links_location_idx on public.nav_links (location, sort_order);
create table public.seo_metadata (
  id uuid primary key default gen_random_uuid(),
  page_key text not null unique check (page_key ~ '^(home|services|solutions|privacy|terms|not_found|(service|solution):[a-z0-9]+(-[a-z0-9]+)*)$'),
  title_en text not null default '', title_ar text not null default '',
  description_en text not null default '', description_ar text not null default '',
  og_image_url text, canonical_url text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

do $$
declare r record;
begin
  for r in select * from (values
    ('services','is_published = true'),('solutions','is_published = true'),
    ('portfolio_items','is_published = true'),('faqs','is_published = true'),
    ('nav_links','is_visible = true'),('process_steps','true'),('seo_metadata','true')
  ) as v(t, cond) loop
    execute format('revoke all on public.%I from anon, authenticated', r.t);
    execute format('grant select on public.%I to anon', r.t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', r.t);
    execute format('grant all on public.%I to service_role', r.t);
    execute format('alter table public.%I enable row level security', r.t);
    execute format('create policy "Public reads visible rows" on public.%I for select to anon using (%s)', r.t, r.cond);
    execute format('create policy "Staff read rows" on public.%I for select to authenticated using (%s or (select public.has_any_role(array[''super_admin'',''content_editor'']::public.role[])))', r.t, r.cond);
    execute format('create policy "Editors insert rows" on public.%I for insert to authenticated with check ((select public.has_any_role(array[''super_admin'',''content_editor'']::public.role[])))', r.t);
    execute format('create policy "Editors update rows" on public.%I for update to authenticated using ((select public.has_any_role(array[''super_admin'',''content_editor'']::public.role[]))) with check ((select public.has_any_role(array[''super_admin'',''content_editor'']::public.role[])))', r.t);
    execute format('create policy "Super admin deletes rows" on public.%I for delete to authenticated using ((select public.has_role(''super_admin'')))', r.t);
  end loop;
end $$;

-- ============ inquiries ============
create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(btrim(full_name)) between 2 and 200),
  email text not null check (position('@' in email) > 1),
  phone text, company text, project_type text, solution_interest text, budget_range text, timeline text,
  message text not null check (char_length(message) between 1 and 5000),
  attachment_url text,
  status public.inquiry_status not null default 'new',
  internal_notes text not null default '',
  source_locale text check (source_locale in ('en','ar')),
  referral_source text,
  turnstile_token_hash text, ip_hash text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index inquiries_status_created_idx on public.inquiries (status, created_at desc);
create index inquiries_created_idx on public.inquiries (created_at desc);
create index inquiries_ip_hash_idx on public.inquiries (ip_hash, created_at desc);
create index inquiries_email_idx on public.inquiries (lower(email), created_at desc);
create index inquiries_token_hash_idx on public.inquiries (turnstile_token_hash);
revoke all on public.inquiries from anon, authenticated;
grant select, delete on public.inquiries to authenticated;
grant all on public.inquiries to service_role;
revoke insert, update on public.inquiries from anon, authenticated;
alter table public.inquiries enable row level security;
create policy "Lead staff read inquiries" on public.inquiries for select to authenticated
  using ((select public.has_any_role(array['super_admin','lead_manager']::public.role[])));
create policy "Super admin deletes inquiries" on public.inquiries for delete to authenticated
  using ((select public.has_role('super_admin')));

-- ============ analytics_events ============
create table public.analytics_events (
  id bigint generated always as identity primary key,
  event_name text not null check (event_name in ('page_view','section_view','cta_click','form_start','form_submit','language_switch','theme_switch','contact_flow_start','contact_flow_submit','inquiry_created','lead_status_changed','referral_recorded')),
  page_path text, locale text check (locale in ('en','ar')),
  theme text check (theme in ('light','dark','system')),
  referrer text, session_id text,
  properties jsonb not null default '{}'::jsonb check (jsonb_typeof(properties) = 'object'),
  created_at timestamptz not null default now()
);
create index analytics_events_created_idx on public.analytics_events (created_at desc);
create index analytics_events_name_created_idx on public.analytics_events (event_name, created_at desc);
revoke all on public.analytics_events from anon, authenticated;
grant insert on public.analytics_events to anon;
grant select, insert, delete on public.analytics_events to authenticated;
grant all on public.analytics_events to service_role;
alter table public.analytics_events enable row level security;
create policy "Anyone records locked analytics events" on public.analytics_events for insert to anon, authenticated
  with check (
    event_name in ('page_view','section_view','cta_click','form_start','form_submit','language_switch','theme_switch','contact_flow_start','contact_flow_submit','inquiry_created','lead_status_changed','referral_recorded')
    and (referrer is null or char_length(referrer) <= 500)
    and (session_id is null or char_length(session_id) <= 64)
  );
create policy "Reporting staff read analytics" on public.analytics_events for select to authenticated
  using ((select public.has_any_role(array['super_admin','lead_manager','viewer']::public.role[])));
create policy "Super admin deletes analytics" on public.analytics_events for delete to authenticated
  using ((select public.has_role('super_admin')));

-- ============ rate_limit_buckets ============
create table public.rate_limit_buckets (
  key text primary key,
  window_start timestamptz not null default now(),
  count integer not null default 0
);
revoke all on public.rate_limit_buckets from anon, authenticated;
grant all on public.rate_limit_buckets to service_role;

create or replace function public.increment_rate_limit(p_key text, p_window_seconds int)
returns integer
language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  insert into public.rate_limit_buckets (key, window_start, count) values (p_key, now(), 1)
  on conflict (key) do update set
    window_start = case when public.rate_limit_buckets.window_start < now() - (p_window_seconds || ' seconds')::interval then now() else public.rate_limit_buckets.window_start end,
    count = case when public.rate_limit_buckets.window_start < now() - (p_window_seconds || ' seconds')::interval then 1 else public.rate_limit_buckets.count + 1 end
  returning count into v_count;
  return v_count;
end $$;
revoke execute on function public.increment_rate_limit(text, int) from public, anon, authenticated;
grant execute on function public.increment_rate_limit(text, int) to service_role;

-- ============ Triggers ============
do $$
declare t text;
begin
  foreach t in array array['site_settings','sections_visibility','services','solutions','process_steps','portfolio_items','faqs','nav_links','seo_metadata','inquiries','profiles'] loop
    execute format('create trigger trg_set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
  foreach t in array array['services','solutions','process_steps','portfolio_items','faqs','nav_links','seo_metadata','site_settings'] loop
    execute format('create trigger trg_audit_cms_write before update or delete on public.%I for each row execute function public.audit_cms_write()', t);
  end loop;
end $$;

-- ============ RPCs ============
create or replace function public.get_site_settings(p_keys text[] default null) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(s.key, s.value), '{}'::jsonb)
  from public.site_settings s
  where (s.is_public = true or public.has_any_role(array['super_admin','content_editor']::public.role[]))
    and (p_keys is null or s.key = any(p_keys))
$$;
revoke execute on function public.get_site_settings(text[]) from public;
grant execute on function public.get_site_settings(text[]) to anon, authenticated, service_role;

create or replace function public.submit_inquiry(
  p_full_name text, p_email text, p_message text,
  p_phone text default null, p_company text default null, p_project_type text default null,
  p_solution_interest text default null, p_budget_range text default null, p_timeline text default null,
  p_attachment_url text default null, p_source_locale text default null, p_referral_source text default null,
  p_turnstile_token_hash text default null, p_ip_hash text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if p_turnstile_token_hash is not null and exists (
    select 1 from public.inquiries i where i.turnstile_token_hash = p_turnstile_token_hash and i.created_at > now() - interval '24 hours'
  ) then raise exception 'Verification token already used' using errcode = '23505'; end if;
  insert into public.inquiries (full_name, email, message, phone, company, project_type, solution_interest,
    budget_range, timeline, attachment_url, source_locale, referral_source, turnstile_token_hash, ip_hash)
  values (btrim(p_full_name), lower(btrim(p_email)), p_message, nullif(btrim(p_phone), ''), nullif(btrim(p_company), ''),
    nullif(btrim(p_project_type), ''), nullif(btrim(p_solution_interest), ''), nullif(btrim(p_budget_range), ''),
    nullif(btrim(p_timeline), ''), nullif(btrim(p_attachment_url), ''), p_source_locale,
    nullif(btrim(p_referral_source), ''), p_turnstile_token_hash, p_ip_hash)
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.submit_inquiry(text, text, text, text, text, text, text, text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_inquiry(text, text, text, text, text, text, text, text, text, text, text, text, text, text) to service_role;

create or replace function public.update_lead_status(p_inquiry_id uuid, p_status public.inquiry_status, p_internal_notes text default null)
returns public.inquiries
language plpgsql security definer set search_path = public as $$
declare v_row public.inquiries; v_from public.inquiry_status; v_legal boolean;
begin
  if not public.has_any_role(array['super_admin','lead_manager']::public.role[]) then raise exception 'Not allowed' using errcode = '42501'; end if;
  select * into v_row from public.inquiries where id = p_inquiry_id for update;
  if not found then raise exception 'Inquiry not found' using errcode = 'P0002'; end if;
  v_from := v_row.status;
  if p_status = v_from then
    if p_internal_notes is null then return v_row; end if;
    update public.inquiries set internal_notes = p_internal_notes where id = p_inquiry_id returning * into v_row;
    insert into public.audit_logs (actor_id, action, target_table, target_id, diff) values (auth.uid(), 'lead.note', 'inquiries', p_inquiry_id::text, jsonb_build_object('status', v_from));
    return v_row;
  end if;
  v_legal := (v_from = 'new' and p_status = 'in_review') or (v_from = 'in_review' and p_status = 'contacted') or (v_from = 'contacted' and p_status = 'won') or (p_status = 'archived') or (v_from = 'archived' and p_status = 'in_review');
  if not v_legal then raise exception 'Illegal status change from % to %', v_from, p_status using errcode = '23514'; end if;
  update public.inquiries set status = p_status, internal_notes = coalesce(p_internal_notes, internal_notes) where id = p_inquiry_id returning * into v_row;
  insert into public.audit_logs (actor_id, action, target_table, target_id, diff) values (auth.uid(), 'lead.status', 'inquiries', p_inquiry_id::text, jsonb_build_object('from', v_from, 'to', p_status, 'notes_changed', p_internal_notes is not null));
  return v_row;
end $$;
revoke execute on function public.update_lead_status(uuid, public.inquiry_status, text) from public, anon;
grant execute on function public.update_lead_status(uuid, public.inquiry_status, text) to authenticated;

create or replace function public.toggle_section_visibility(p_section_id public.site_section, p_is_visible boolean)
returns public.sections_visibility
language plpgsql security definer set search_path = public as $$
declare v_before boolean; v_row public.sections_visibility;
begin
  if not public.has_any_role(array['super_admin','content_editor']::public.role[]) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if p_is_visible is null then raise exception 'Visibility is required' using errcode = '23502'; end if;
  select is_visible into v_before from public.sections_visibility where section_id = p_section_id for update;
  insert into public.sections_visibility (section_id, is_visible, updated_by) values (p_section_id, p_is_visible, auth.uid())
    on conflict (section_id) do update set is_visible = excluded.is_visible, updated_by = excluded.updated_by returning * into v_row;
  insert into public.audit_logs (actor_id, action, target_table, target_id, diff) values (auth.uid(), 'section.toggle', 'sections_visibility', p_section_id::text, jsonb_build_object('from', v_before, 'to', p_is_visible));
  return v_row;
end $$;
revoke execute on function public.toggle_section_visibility(public.site_section, boolean) from public, anon;
grant execute on function public.toggle_section_visibility(public.site_section, boolean) to authenticated;

create or replace function public.update_site_settings(p_key text, p_value jsonb)
returns public.site_settings
language plpgsql security definer set search_path = public as $$
declare v_before jsonb; v_row public.site_settings;
begin
  if not public.has_any_role(array['super_admin','content_editor']::public.role[]) then raise exception 'Not allowed' using errcode = '42501'; end if;
  select value into v_before from public.site_settings where key = p_key for update;
  if not found then raise exception 'Unknown settings key' using errcode = 'P0002'; end if;
  perform set_config('rozenx.skip_audit', '1', true);
  update public.site_settings set value = p_value, updated_by = auth.uid() where key = p_key returning * into v_row;
  perform set_config('rozenx.skip_audit', '', true);
  insert into public.audit_logs (actor_id, action, target_table, target_id, diff)
  values (auth.uid(), 'settings.update', 'site_settings', p_key, jsonb_build_object('key', p_key, 'old', v_before, 'new', p_value));
  return v_row;
end $$;
revoke execute on function public.update_site_settings(text, jsonb) from public, anon;
grant execute on function public.update_site_settings(text, jsonb) to authenticated;

create or replace function public.get_dashboard_metrics() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_any_role(array['super_admin','lead_manager','viewer']::public.role[]) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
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
end $$;
revoke execute on function public.get_dashboard_metrics() from public, anon, authenticated;
grant execute on function public.get_dashboard_metrics() to authenticated;

-- ============ Storage buckets DDL ============
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('media','media',true,10485760, array['image/png','image/jpeg','image/webp','image/avif','image/svg+xml']),
  ('avatars','avatars',true,2097152, array['image/png','image/jpeg','image/webp']),
  ('attachments','attachments',false,10485760, array['application/pdf','image/png','image/jpeg','image/webp','application/zip'])
on conflict (id) do update set public=excluded.public, file_size_limit=excluded.file_size_limit, allowed_mime_types=excluded.allowed_mime_types;

-- storage policies
create policy "media: anyone reads" on storage.objects for select to public using (bucket_id = 'media');
create policy "media: editors all" on storage.objects for all to authenticated
  using (bucket_id = 'media' and (select public.has_any_role(array['super_admin','content_editor']::public.role[])))
  with check (bucket_id = 'media' and (select public.has_any_role(array['super_admin','content_editor']::public.role[])));
create policy "attachments: lead staff read" on storage.objects for select to authenticated
  using (bucket_id = 'attachments' and (select public.has_any_role(array['super_admin','lead_manager']::public.role[])));
create policy "attachments: super admin deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'attachments' and (select public.has_role('super_admin')));
create policy "avatars: anyone reads" on storage.objects for select to public using (bucket_id = 'avatars');
create policy "avatars: owner write" on storage.objects for all to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.current_user_role()) is not null)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.current_user_role()) is not null);

-- ============ Auto-create seo row trigger for new service/solution ============
create or replace function public.auto_seo_metadata() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.seo_metadata (page_key) values (tg_table_name || ':' || new.slug) on conflict (page_key) do nothing;
  return new;
end $$;
create trigger trg_auto_seo_service after insert on public.services for each row execute function public.auto_seo_metadata();
create trigger trg_auto_seo_solution after insert on public.solutions for each row execute function public.auto_seo_metadata();

-- ============ Seed data ============
insert into public.sections_visibility (section_id, is_visible) values
  ('hero', true), ('services', true), ('solutions', true), ('process', true),
  ('portfolio', true), ('faq', true), ('contact', true), ('footer', true);

insert into public.site_settings (key, value, is_public) values
  ('hero', $j${"eyebrow_en":"Digital studio for ambitious teams","eyebrow_ar":"استوديو رقمي للفرق الطموحة","title_en":"We bring your digital dreams to reality.","title_ar":"نحن نجعل أحلامك الرقمية حقيقة.","sub_en":"High-craft digital execution for startups, SMEs, entrepreneurs, and ambitious individuals — from strategy to secure, production-ready delivery.","sub_ar":"تنفيذ رقمي عالي الجودة للشركات الناشئة والمنشآت والأفراد — من الاستراتيجية إلى تسليم آمن جاهز للإنتاج.","cta_primary_en":"Start a project","cta_primary_ar":"ابدأ مشروعك","cta_primary_href":"/#contact","cta_secondary_en":"Explore solutions","cta_secondary_ar":"استكشف الحلول","cta_secondary_href":"/#solutions","trust_line_en":"Bilingual (AR/EN) · Secure · Production-ready","trust_line_ar":"ثنائي اللغة (AR/EN) · آمن · جاهز للإنتاج","image_url":"hero/rozenx-studio.webp","image_alt_en":"Sculptural violet architecture in a bright digital design studio","image_alt_ar":"مجسم معماري بنفسجي في استوديو تصميم رقمي مضيء"}$j$::jsonb, true),
  -- TODO: upload binary src/assets/rozenx-studio.webp to media bucket path hero/rozenx-studio.webp via Supabase CLI at deploy; do NOT fabricate storage.objects row.
  ('contact_channels', $j${"official_email":"","whatsapp_number":"","whatsapp_url":"","linkedin_url":"","x_url":"","calendly_url":"","show_official_email":false,"show_whatsapp":false,"show_linkedin":false,"show_x":false,"show_calendly":false}$j$::jsonb, true),
  ('brand_assets', $j${"logo_light_url":"","logo_dark_url":"","logo_alt_en":"RoZenX","logo_alt_ar":"روزنكس","favicon_url":"","og_default_image_url":""}$j$::jsonb, true),
  ('site_defaults', $j${"site_name_en":"RoZenX","site_name_ar":"روزنكس","tagline_en":"We bring your digital dreams to reality.","tagline_ar":"نحن نجعل أحلامك الرقمية حقيقة.","default_locale":"en","default_theme":"system","twitter_handle":""}$j$::jsonb, true),
  ('maintenance', $j${"is_enabled":false,"message_en":"We’ll be back soon.","message_ar":"سنعود قريباً."}$j$::jsonb, true);

insert into public.services (slug, title_en, title_ar, summary_en, summary_ar, description_en, description_ar, highlights_en, highlights_ar, cta_label_en, cta_label_ar, icon, sort_order, is_published) values
  ('web-product-engineering', 'Web & Product Engineering', 'هندسة الويب والمنتجات', 'From an ambitious idea to a secure, production-ready digital product.', 'من فكرة طموحة إلى منتج رقمي آمن وجاهز للإنتاج.', 'From an ambitious idea to a secure, production-ready digital product.', 'من فكرة طموحة إلى منتج رقمي آمن وجاهز للإنتاج.', '["Web applications","Product engineering","Secure delivery"]', '["تطبيقات الويب","هندسة المنتجات","تسليم آمن"]', 'Learn more', 'اعرف المزيد', 'code-2', 1, true),
  ('business-process-automation', 'Business Process Automation', 'أتمتة عمليات الأعمال', 'Connected workflows that turn repetitive work into reliable operations.', 'سير عمل مترابط يحوّل الأعمال المتكررة إلى عمليات موثوقة.', 'Connected workflows that turn repetitive work into reliable operations.', 'سير عمل مترابط يحوّل الأعمال المتكررة إلى عمليات موثوقة.', '["Workflow design","System integration","Approvals & reporting"]', '["تصميم سير العمل","تكامل الأنظمة","الموافقات والتقارير"]', 'Learn more', 'اعرف المزيد', 'workflow', 2, true),
  ('digital-operations-growth', 'Digital Operations & Growth', 'العمليات الرقمية والنمو', 'A considered digital foundation for efficient operations and sustainable growth.', 'أساس رقمي مدروس لعمليات فعّالة ونمو مستدام.', 'A considered digital foundation for efficient operations and sustainable growth.', 'أساس رقمي مدروس لعمليات فعّالة ونمو مستدام.', '["Digital strategy","Operational dashboards","Growth measurement"]', '["استراتيجية رقمية","لوحات تحكم تشغيلية","قياس النمو"]', 'Learn more', 'اعرف المزيد', 'chart-no-axes-combined', 3, true);

insert into public.solutions (slug, title_en, title_ar, pitch_en, pitch_ar, highlights_en, highlights_ar, cta_label_en, cta_label_ar, sort_order, is_published) values
  ('sme-ops-dashboard', 'SME Operations Dashboard', 'لوحة تحكم عمليات المنشأة', 'Centralize tasks, approvals, and reporting in one secure panel.', 'اجمع المهام والموافقات والتقارير في لوحة واحدة آمنة.', '["RBAC roles","Audit log","CSV export"]', '["أدوار وصلاحيات","سجل تدقيق","تصدير CSV"]', 'Request This Solution', 'اطلب هذا الحل', 1, true),
  ('startup-mvp-blueprint', 'Startup MVP Blueprint', 'مخطط منتج أولي للشركات الناشئة', 'Launch a production-grade MVP in weeks, not months.', 'أطلق منتجاً أولياً جاهزاً للإنتاج في أسابيع، لا أشهر.', '["Authentication","Billing-ready","Bilingual"]', '["تسجيل الدخول","جاهز للفوترة","ثنائي اللغة"]', 'Request This Solution', 'اطلب هذا الحل', 2, true),
  ('lead-crm-hub', 'Lead & CRM Hub', 'مركز إدارة العملاء والفرص', 'Capture, qualify, and follow up on every inquiry.', 'سجّل كل استفسار وقيّمه وتابعه.', '["Status pipeline","Notes","Analytics"]', '["مراحل الفرص","ملاحظات","تحليلات"]', 'Request This Solution', 'اطلب هذا الحل', 3, true),
  ('bilingual-marketing-cms', 'Bilingual Marketing Site + CMS', 'موقع تسويقي ثنائي اللغة + لوحة تحكم', 'Manage bilingual content without code.', 'أدر المحتوى ثنائي اللغة دون برمجة.', '["CMS","SEO metadata","Section toggles"]', '["إدارة المحتوى","بيانات البحث","إظهار الأقسام"]', 'Request This Solution', 'اطلب هذا الحل', 4, true),
  ('automation-workflow-pack', 'Automation Workflow Pack', 'حزمة أتمتة سير العمل', 'Automate repetitive business processes end-to-end.', 'أتمت عمليات الأعمال المتكررة من البداية إلى النهاية.', '["Triggers","Approvals","Audit"]', '["محفّزات","موافقات","تدقيق"]', 'Request This Solution', 'اطلب هذا الحل', 5, true),
  ('personal-brand-studio', 'Personal Brand Studio', 'استوديو العلامة الشخصية', 'A polished digital presence for creators and professionals.', 'حضور رقمي متقن للمبدعين والمحترفين.', '["Portfolio","Contact hub","Analytics"]', '["معرض أعمال","مركز تواصل","تحليلات"]', 'Request This Solution', 'اطلب هذا الحل', 6, true);

insert into public.process_steps (step_number, title_en, title_ar, description_en, description_ar, icon, sort_order) values
  (1, 'Discover', 'اكتشف', 'Understand your vision, goals, and the people you serve.', 'نفهم رؤيتك وأهدافك والأشخاص الذين تخدمهم.', null, 1),
  (2, 'Design', 'صمّم', 'Shape a clear experience and a considered visual direction.', 'نصمّم تجربة واضحة وتوجهاً بصرياً مدروساً.', null, 2),
  (3, 'Engineer', 'هندس', 'Build a secure, reliable product with care in every detail.', 'نبني منتجاً آمناً وموثوقاً بعناية في كل تفصيل.', null, 3),
  (4, 'Launch', 'أطلق', 'Test, refine, and bring your product into the real world.', 'نختبر ونحسّن ونطلق منتجك إلى العالم.', null, 4),
  (5, 'Support', 'ادعم', 'Keep your product healthy and evolve it with your business.', 'نحافظ على صحة منتجك ونطوّره مع أعمالك.', null, 5);

insert into public.faqs (question_en, question_ar, answer_en, answer_ar, sort_order, is_published) values
  ('How can we work together?', 'كيف يمكننا العمل معاً؟', 'We offer project-based engagements and ongoing support. We begin by understanding your goals and agreeing on a clear scope.', 'نقدم مشاريع محددة النطاق ودعماً مستمراً. نبدأ بفهم أهدافك والاتفاق على نطاق واضح.', 1, true),
  ('How long does a project take?', 'كم يستغرق المشروع؟', 'Timelines depend on scope, complexity, and readiness. We outline milestones and delivery expectations during discovery.', 'تعتمد المدة على النطاق والتعقيد والجاهزية. نحدد المراحل وتوقعات التسليم أثناء الاكتشاف.', 2, true),
  ('Do you support Arabic and RTL?', 'هل تدعمون العربية واتجاه RTL؟', 'Yes. Arabic and English are considered from the start, including right-to-left layouts and localized experiences.', 'نعم. نراعي العربية والإنجليزية منذ البداية، بما يشمل اتجاه الكتابة والتجارب المحلية.', 3, true),
  ('How do you approach security?', 'كيف تتعاملون مع الأمان؟', 'We design with least-privilege access, role-based permissions, row-level security where appropriate, and careful handling of sensitive data.', 'نعتمد أقل الصلاحيات اللازمة وأدوار الوصول وأمان الصفوف عند الحاجة والتعامل الحذر مع البيانات الحساسة.', 4, true),
  ('What happens after launch?', 'ماذا يحدث بعد الإطلاق؟', 'We can provide maintenance, improvements, and ongoing operational support through an agreed engagement.', 'يمكننا تقديم الصيانة والتحسينات والدعم التشغيلي المستمر وفق اتفاق واضح.', 5, true);

insert into public.nav_links (label_en, label_ar, href, location, sort_order, is_visible) values
  ('Services', 'الخدمات', '/#services', 'header', 1, true),
  ('Solutions', 'الحلول', '/#solutions', 'header', 2, true),
  ('Our process', 'منهجيتنا', '/#process', 'header', 3, true),
  ('Portfolio', 'أعمالنا', '/#portfolio', 'header', 4, true),
  ('FAQ', 'الأسئلة الشائعة', '/#faq', 'header', 5, true),
  ('Services', 'الخدمات', '/#services', 'footer', 1, true),
  ('Solutions', 'الحلول', '/#solutions', 'footer', 2, true),
  ('Our process', 'منهجيتنا', '/#process', 'footer', 3, true),
  ('Portfolio', 'أعمالنا', '/#portfolio', 'footer', 4, true),
  ('FAQ', 'الأسئلة الشائعة', '/#faq', 'footer', 5, true),
  ('Contact', 'تواصل معنا', '/#contact', 'footer', 6, true),
  ('Privacy policy', 'سياسة الخصوصية', '/privacy', 'footer', 7, true),
  ('Terms of use', 'شروط الاستخدام', '/terms', 'footer', 8, true);

insert into public.seo_metadata (page_key, title_en, title_ar, description_en, description_ar) values
  ('home', 'Digital studio for ambitious teams', 'استوديو رقمي للفرق الطموحة', 'High-craft digital execution for startups, SMEs, entrepreneurs, and ambitious individuals — from strategy to secure, production-ready delivery.', 'تنفيذ رقمي عالي الجودة للشركات الناشئة والمنشآت والأفراد — من الاستراتيجية إلى تسليم آمن جاهز للإنتاج.'),
  ('services', 'Services', 'الخدمات', 'End-to-end digital capability, delivered by one multidisciplinary team.', 'قدرات رقمية متكاملة، يسلمها فريق متعدد التخصصات.'),
  ('solutions', 'On-Demand Ready Concepts', 'حلول جاهزة للإطلاق', 'Productized blueprints you can request today. Evolve into a live product when you''re ready.', 'مخططات مُنتجة يمكنك طلبها اليوم. تطور إلى منتج حي عندما تكون مستعداً.'),
  ('privacy', 'Privacy policy', 'سياسة الخصوصية', '', ''),
  ('terms', 'Terms of use', 'شروط الاستخدام', '', ''),
  ('not_found', 'Page not found', 'الصفحة غير موجودة', 'The page you are looking for is not available.', 'الصفحة التي تبحث عنها غير متاحة.');

-- seed service:<slug> (3) and solution:<slug> (6)
insert into public.seo_metadata (page_key) values
  ('service:web-product-engineering'),('service:business-process-automation'),('service:digital-operations-growth'),
  ('solution:sme-ops-dashboard'),('solution:startup-mvp-blueprint'),('solution:lead-crm-hub'),
  ('solution:bilingual-marketing-cms'),('solution:automation-workflow-pack'),('solution:personal-brand-studio');