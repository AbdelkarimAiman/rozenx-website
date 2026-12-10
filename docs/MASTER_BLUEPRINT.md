# MASTER BLUEPRINT — RoZenX Official Website & Dynamic Control Panel (PRJ-01)

Self-contained, contradiction-free reference for Lovable, Claude Code (`fcc`), and Antigravity. Synthesized from `specs/01–07` and `meetings/2026-12-08-prj01-website-kickoff.md` (`reviews/08-rebel-adversarial-audit.md` APPROVED, Gate 3). Specification phase only — zero application code (`src/`).

---

## 1. Executive Summary & Locked Brand Rules

- **Product:** RoZenX flagship bilingual (`ar`/RTL + `en`/LTR) marketing & lead-generation website + full-featured Admin CMS & Lead CRM control panel.
- **Tagline (USP):** _"We bring your digital dreams to reality."_ / _"نحن نجعل أحلامك الرقمية حقيقة."_
- **Positioning:** On-demand solution blueprints / productized concepts (no live off-the-shelf products or checkout in v1).
- **Brand Framing Rule (LOCKED):** Showcase RoZenX's multidisciplinary divisions as human operational excellence. NEVER mention, imply, or hint at AI or virtual agents in any public-facing copy, SEO metadata, or UI.
- **Dynamic Content Rule (LOCKED):** Zero hardcoded emails, phone numbers, WhatsApp links, social handles, or public copy. Every public string, contact channel, and SEO tag resolves dynamically from Supabase CMS / `site_settings` (with `localizedField()` falling back from `*_ar` to `*_en` when `_ar` is empty; slugs are language-neutral ASCII kebab-case).
- **Delivery Pipeline:** Lovable (5 stages) → Claude Code (`fcc`, RLS/Edge Function/CI precision) → Antigravity (audit) → Vercel (hosting).

---

## 2. Tech Stack & Design System Baseline

- **Frontend:** React 18.3+ (Vite 5+), TypeScript 5+ (`strict: true`), Tailwind CSS 3.4+ (`darkMode: 'class'`), shadcn/ui (Radix primitives, owned in `src/components/ui/`), Framer Motion 11+ (`MotionConfig reducedMotion="user"`), `lucide-react`, `react-router-dom` v6, `react-i18next`, `@tanstack/react-query` v5, `react-hook-form` + `zod`, `recharts` (lazy-loaded, admin-only).
- **Backend:** Supabase (PostgreSQL, Auth, RLS, Storage, Deno Edge Functions).
- **Anti-Spam:** Cloudflare Turnstile + server-side rate limiting + Zod + honeypot.
- **Hosting:** Vercel (production branch `master`, Node 20.x LTS).

### 2.1 Color Tokens (`:root` Light / `.dark` Dark — HSL values)

| Token           | Light (`:root`) | Dark (`.dark`) | Token                      | Light (`:root`) | Dark (`.dark`) |
| --------------- | --------------- | -------------- | -------------------------- | --------------- | -------------- |
| `--background`  | `0 0% 100%`     | `222 47% 6%`   | `--foreground`             | `222 47% 11%`   | `210 40% 98%`  |
| `--card`        | `0 0% 100%`     | `222 47% 9%`   | `--card-foreground`        | `222 47% 11%`   | `210 40% 98%`  |
| `--popover`     | `0 0% 100%`     | `222 47% 9%`   | `--popover-foreground`     | `222 47% 11%`   | `210 40% 98%`  |
| `--primary`     | `252 85% 58%`   | `252 90% 65%`  | `--primary-foreground`     | `0 0% 100%`     | `0 0% 100%`    |
| `--secondary`   | `210 40% 96%`   | `222 30% 16%`  | `--secondary-foreground`   | `222 47% 11%`   | `210 40% 98%`  |
| `--muted`       | `210 40% 96%`   | `222 30% 16%`  | `--muted-foreground`       | `215 16% 47%`   | `215 20% 65%`  |
| `--accent`      | `252 85% 96%`   | `252 30% 18%`  | `--accent-foreground`      | `252 85% 38%`   | `252 90% 75%`  |
| `--destructive` | `0 84% 60%`     | `0 72% 55%`    | `--destructive-foreground` | `0 0% 100%`     | `0 0% 100%`    |
| `--border`      | `214 32% 91%`   | `222 30% 18%`  | `--input`                  | `214 32% 91%`   | `222 30% 18%`  |
| `--ring`        | `252 85% 58%`   | `252 90% 65%`  | `--radius`                 | `0.75rem`       | `0.75rem`      |

- **Semantic tokens (Light & Dark):** `--success: 142 71% 45%`, `--warning: 38 92% 50%`, `--info: 199 89% 48%`.
- **Admin Chart Palette:** `--chart-1: 252 85% 58%`, `--chart-2: 199 89% 48%`, `--chart-3: 142 71% 45%`, `--chart-4: 38 92% 50%`, `--chart-5: 0 84% 60%` (never color-only; pair with labels/patterns).

### 2.2 Typography, RTL, Theme & Motion

- **Fonts:** Self-hosted via `@fontsource` (zero Google Fonts runtime). EN: **Inter** (variable, 400–800); AR: **IBM Plex Sans Arabic** (400–700, Cairo acceptable fallback if unavailable — lock one, never mix); Admin mono: **JetBrains Mono**. `font-display: swap`, subset latin + arabic, preload weights 400/600/700; Arabic line-height +0.1–0.15, zero letter-spacing.
- **Breakpoints & Layout:** `sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`, `2xl: 1536px`; container `max-w-7xl`; touch targets ≥ 44×44px.
- **RTL & i18n:** Locale is client state (`localStorage['rozenx-locale']`, not a URL segment). Switching sets `<html lang="en|ar">` and `dir="ltr|rtl"`. Tailwind logical properties only (`ms/me/ps/pe/start/end/text-start/border-s`) — physical `ml/mr/pl/pr/left/right` banned. Directional icons flip via `rtl:rotate-180`; logos/social icons never flip. Numeric/email/phone/diff inputs keep `dir="ltr"`.
- **Theme Pre-Paint:** `localStorage['rozenx-theme']` (`light|dark|system`, default `system`). External blocking script `/theme-init.js` in `<head>` (no inline `<script>`, CSP-safe) applies `lang`, `dir`, and `.dark` before first paint.

---

## 3. Site Architecture & Section Order

- **Public Routes:** `/` (flagship single-page Home), `/services/:slug`, `/solutions/:slug`, `/privacy`, `/terms`, `*` (404).
- **Home 8 Locked Section IDs (in fixed order, toggleable via `sections_visibility`):**
  1. `hero`
  2. `services`
  3. `solutions`
  4. `process`
  5. `portfolio`
  6. `faq`
  7. `contact`
  8. `footer`
     When `is_visible = false`, the section is omitted from the DOM (no empty wrapper artifact; for `footer`, the rich footer block hides while the minimal legal line stays rendered).
- **Admin Routes (`/admin/*`, auth-gated):**
  - `/admin/login` (standalone, email/password, no sign-up link)
  - `/admin` (role-shaped Dashboard)
  - `/admin/content/hero`, `/admin/content/services`, `/admin/content/solutions`, `/admin/content/process`, `/admin/content/portfolio`, `/admin/content/faq`, `/admin/content/navigation`, `/admin/content/seo`, `/admin/content/sections`
  - `/admin/leads` (+ `/admin/leads/:id` drawer/page)
  - `/admin/analytics`
  - `/admin/users` (`super_admin` only)
  - `/admin/audit` (`super_admin` only)
  - `/admin/settings` (4 tabbed `site_settings` keys)
  - `/admin/profile` (own `full_name` & avatar)

---

## 4. Database Schema, Locked Keys, Buckets & Events

### 4.1 Enums & Helper Functions

- `public.role`: `'super_admin' | 'content_editor' | 'lead_manager' | 'viewer'`
- `public.inquiry_status`: `'new' | 'in_review' | 'contacted' | 'won' | 'archived'`
- `public.site_section`: `'hero' | 'services' | 'solutions' | 'process' | 'portfolio' | 'faq' | 'contact' | 'footer'`
- `public.nav_location`: `'header' | 'footer'`
- **Security-definer role helpers (`set search_path = public`):**
  - `current_user_role()` → returns `role` from `profiles` where `id = auth.uid() and is_active = true` (returns `null` if suspended/missing — prevents RLS recursion on `profiles`).
  - `has_role(any_role public.role)` → `current_user_role() is not null and current_user_role() = any_role`.
  - `has_any_role(roles public.role[])` → `current_user_role() = any(roles)`.

### 4.2 All 13 Tables & Exact Columns

| #   | Table                 | Exact Columns (with types & key constraints)                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `site_settings`       | `id` (uuid PK), `key` (text unique, `site_settings_locked_keys` CHECK), `value` (jsonb object), `is_public` (bool default true), `updated_by` (uuid FK→profiles), `created_at`, `updated_at`                                                                                                                                                                                                                                                                                                                               |
| 2   | `sections_visibility` | `section_id` (`site_section` PK), `is_visible` (bool default true), `updated_by` (uuid FK→profiles), `created_at`, `updated_at`                                                                                                                                                                                                                                                                                                                                                                                            |
| 3   | `services`            | `id` (uuid PK), `slug` (text unique kebab-case), `title_en` (non-empty), `title_ar`, `summary_en`, `summary_ar`, `description_en`, `description_ar`, `highlights_en` (jsonb array), `highlights_ar` (jsonb array), `cta_label_en`, `cta_label_ar`, `icon` (text nullable), `sort_order` (int), `is_published` (bool), `created_at`, `updated_at`                                                                                                                                                                           |
| 4   | `solutions`           | `id` (uuid PK), `slug` (text unique kebab-case), `title_en` (non-empty), `title_ar`, `pitch_en`, `pitch_ar`, `highlights_en` (jsonb array), `highlights_ar` (jsonb array), `cta_label_en`, `cta_label_ar`, `sort_order` (int), `is_published` (bool), `created_at`, `updated_at`                                                                                                                                                                                                                                           |
| 5   | `process_steps`       | `id` (uuid PK), `step_number` (int unique >0), `title_en` (non-empty), `title_ar`, `description_en`, `description_ar`, `icon` (text nullable), `sort_order` (int), `created_at`, `updated_at`                                                                                                                                                                                                                                                                                                                              |
| 6   | `portfolio_items`     | `id` (uuid PK), `slug` (text unique kebab-case), `title_en` (non-empty), `title_ar`, `client_en`, `client_ar`, `summary_en`, `summary_ar`, `cover_image_url` (text nullable), `gallery` (jsonb array), `tags` (text[]), `is_published` (bool), `sort_order` (int), `created_at`, `updated_at`                                                                                                                                                                                                                              |
| 7   | `faqs`                | `id` (uuid PK), `question_en` (non-empty), `question_ar`, `answer_en`, `answer_ar`, `sort_order` (int), `is_published` (bool), `created_at`, `updated_at`                                                                                                                                                                                                                                                                                                                                                                  |
| 8   | `nav_links`           | `id` (uuid PK), `label_en` (non-empty), `label_ar`, `href` (CHECK `/%`, `http(s)://%`, `mailto:%`), `location` (`nav_location`), `sort_order` (int), `is_visible` (bool), `created_at`, `updated_at`                                                                                                                                                                                                                                                                                                                       |
| 9   | `seo_metadata`        | `id` (uuid PK), `page_key` (text unique: `home\|services\|solutions\|privacy\|terms\|not_found` or `service:<slug>\|solution:<slug>`), `title_en`, `title_ar`, `description_en`, `description_ar`, `og_image_url` (nullable), `canonical_url` (nullable), `created_at`, `updated_at`                                                                                                                                                                                                                                       |
| 10  | `inquiries`           | `id` (uuid PK), `full_name` (2–200), `email` (`@` check), `phone` (nullable), `company` (nullable), `project_type` (nullable), `solution_interest` (nullable), `budget_range` (nullable), `timeline` (nullable), `message` (1–5000), `attachment_url` (storage path, nullable), `status` (`inquiry_status` default `'new'`), `internal_notes` (text default `''`), `source_locale` (`'en'\|'ar'\|null`), `referral_source` (nullable), `turnstile_token_hash` (nullable), `ip_hash` (nullable), `created_at`, `updated_at` |
| 11  | `profiles`            | `id` (uuid PK = `auth.users.id`), `email` (unique), `full_name`, `role` (`role` default `'viewer'`), `is_active` (bool default true), `invited_by` (uuid FK→profiles), `created_at`, `updated_at`                                                                                                                                                                                                                                                                                                                          |
| 12  | `audit_logs`          | `id` (uuid PK), `actor_id` (uuid FK→profiles), `action` (non-empty text), `target_table` (text), `target_id` (text nullable), `diff` (jsonb object), `ip_hash` (text nullable), `created_at` (append-only, no `updated_at`)                                                                                                                                                                                                                                                                                                |
| 13  | `analytics_events`    | `id` (bigint identity PK), `event_name` (CHECK 12 locked names), `page_path` (nullable), `locale` (`'en'\|'ar'\|null`), `theme` (`'light'\|'dark'\|'system'\|null`), `referrer` (nullable ≤500), `session_id` (nullable ≤64), `properties` (jsonb object), `created_at` (no `updated_at`)                                                                                                                                                                                                                                  |

- **Triggers:** `set_updated_at()` on tables 1–11; `guard_profile_privilege()` BEFORE UPDATE on `profiles` (blocks non-`super_admin` changing `role`/`is_active`/`invited_by`; blocks self-demote/self-suspend; blocks demoting/suspending the last active `super_admin` with `42501`); `audit_cms_write()` BEFORE UPDATE OR DELETE (`security definer`) on `services`, `solutions`, `process_steps`, `portfolio_items`, `faqs`, `nav_links`, `seo_metadata`, `site_settings` (excluded on `inquiries` & `sections_visibility` because their RPCs insert `audit_logs` atomically).

### 4.3 `site_settings` 5 Locked Keys & Exact JSON Schemas (DB CHECK Enforced)

| `key`                        | Exact JSON Keys inside `value`                                                                                                                                                                                                                                                                                                                                    |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero` (17 keys)             | `eyebrow_en`, `eyebrow_ar`, `title_en`, `title_ar`, `sub_en`, `sub_ar`, `cta_primary_en`, `cta_primary_ar`, `cta_primary_href`, `cta_secondary_en`, `cta_secondary_ar`, `cta_secondary_href`, `trust_line_en`, `trust_line_ar`, `image_url` (`string\|null`), `image_alt_en`, `image_alt_ar`                                                                      |
| `contact_channels` (11 keys) | `official_email` (string, ONLY public `mailto:`), `whatsapp_number` (`+digits\|null`), `whatsapp_url` (derived `https://wa.me/<digits>\|null`), `linkedin_url` (`string\|null`), `x_url` (`string\|null`), `calendly_url` (`string\|null`), `show_official_email` (bool), `show_whatsapp` (bool), `show_linkedin` (bool), `show_x` (bool), `show_calendly` (bool) |
| `brand_assets` (6 keys)      | `logo_light_url` (`string\|null`), `logo_dark_url` (`string\|null`), `logo_alt_en`, `logo_alt_ar`, `favicon_url` (`string\|null`), `og_default_image_url` (`string\|null`, 1200×630)                                                                                                                                                                              |
| `site_defaults` (7 keys)     | `site_name_en`, `site_name_ar`, `tagline_en`, `tagline_ar`, `default_locale` (`'en'\|'ar'`), `default_theme` (`'system'\|'light'\|'dark'`), `twitter_handle` (`string\|null`)                                                                                                                                                                                     |
| `maintenance` (3 keys)       | `is_enabled` (bool), `message_en`, `message_ar`                                                                                                                                                                                                                                                                                                                   |

### 4.4 Storage Buckets (3) & Policies

| Bucket        | Visibility  | Size Limit         | Allowed MIME Types                                                    | Policies                                                                                                                                                                                                                                                                                 |
| ------------- | ----------- | ------------------ | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `media`       | Public read | 10 MB (`10485760`) | `image/png, image/jpeg, image/webp, image/avif, image/svg+xml`        | `select to public`; `for all to authenticated` (`super_admin` or `content_editor`)                                                                                                                                                                                                       |
| `attachments` | Private     | 10 MB (`10485760`) | `application/pdf, image/png, image/jpeg, image/webp, application/zip` | No anon/public policy; `select` (`super_admin`, `lead_manager`); `delete` (`super_admin`); uploads via signed PUT from `contact-form-submit` (`attachments/pending/<upload_uuid>/...` moved to `attachments/<inquiry_uuid>/<uuid>-<sanitized>`); CRM reads via signed GET (TTL ≤ 15 min) |
| `avatars`     | Public read | 2 MB (`2097152`)   | `image/png, image/jpeg, image/webp`                                   | `select to public`; `for all to authenticated` where `(storage.foldername(name))[1] = auth.uid()::text`                                                                                                                                                                                  |

### 4.5 Locked 12 Analytics Event Names (`analytics_events.event_name`)

`page_view`, `section_view`, `cta_click`, `form_start`, `form_submit`, `language_switch`, `theme_switch`, `contact_flow_start`, `contact_flow_submit`, `inquiry_created`, `lead_status_changed`, `referral_recorded`. (No PII ever; client `session_id` is random UUID in `sessionStorage`.)

---

## 5. Auth, RBAC Matrix & RLS Rules

- **Auth Posture:** Email/password sign-in (`/admin/login`) + magic-link invite/reset only. `enable_signup = false` (no self-registration anywhere). Role is resolved from `profiles` per query via `current_user_role()`, never stored in JWT `app_metadata`. Suspended users (`is_active = false`) resolve to `null` role (all queries including own-profile read denied; client signs out immediately).
- **RLS Enabled on All 13 Tables (Default-Deny):**

| Table                                              | `anon`                                   | `super_admin`                                 | `content_editor`                             | `lead_manager`                               | `viewer`                                     |
| -------------------------------------------------- | ---------------------------------------- | --------------------------------------------- | -------------------------------------------- | -------------------------------------------- | -------------------------------------------- |
| `site_settings`                                    | R (`is_public`)                          | R/I/D + U via `update_site_settings` RPC      | R/I + U via `update_site_settings` RPC       | R (`is_public`)                              | R (`is_public`)                              |
| `sections_visibility`                              | R all                                    | R/I/D + U via `toggle_section_visibility` RPC | R/I + U via `toggle_section_visibility` RPC  | R all                                        | R all                                        |
| `services`, `solutions`, `portfolio_items`, `faqs` | R (`is_published`)                       | ALL                                           | R/I/U (**no DELETE**)                        | R (`is_published`)                           | R (`is_published`)                           |
| `process_steps`, `seo_metadata`                    | R all                                    | ALL                                           | R/I/U (**no DELETE**)                        | R all                                        | R all                                        |
| `nav_links`                                        | R (`is_visible`)                         | ALL                                           | R/I/U (**no DELETE**)                        | R (`is_visible`)                             | R (`is_visible`)                             |
| `inquiries`                                        | — (insert via `submit_inquiry` RPC only) | R/D + U via `update_lead_status` RPC          | —                                            | R + U via `update_lead_status` RPC           | —                                            |
| `profiles`                                         | —                                        | ALL                                           | Own R (`is_active=true`) + Own U `full_name` | Own R (`is_active=true`) + Own U `full_name` | Own R (`is_active=true`) + Own U `full_name` |
| `audit_logs`                                       | —                                        | R only                                        | —                                            | —                                            | —                                            |
| `analytics_events`                                 | INSERT only                              | R + DELETE                                    | — (blind INSERT via `to public`)             | R                                            | R                                            |

- **Mandatory `REVOKE`s:**
  - `REVOKE UPDATE ON public.site_settings FROM anon, authenticated;`
  - `REVOKE UPDATE ON public.sections_visibility FROM anon, authenticated;`
  - `REVOKE INSERT, UPDATE ON public.inquiries FROM anon, authenticated;`
  - `REVOKE EXECUTE ON FUNCTION public.submit_inquiry(...) FROM public, anon, authenticated; GRANT EXECUTE ... TO service_role;`
  - `REVOKE EXECUTE ON FUNCTION public.get_dashboard_metrics() FROM public, anon, authenticated; GRANT EXECUTE ... TO authenticated;` (in-body `has_any_role(array['super_admin','lead_manager','viewer'])` guard raises `42501`).

---

## 6. RPCs (6), Edge Functions (4) & 16-Column CSV Export

### 6.1 Six Security-Definer RPCs (`search_path = public`)

1. `get_site_settings(p_keys text[] default null)` → returns `(key, value)`; anon gets `is_public=true`, staff gets all.
2. `submit_inquiry(p_full_name, p_email, p_phone, p_company, p_project_type, p_solution_interest, p_budget_range, p_timeline, p_message, p_attachment_url, p_source_locale, p_referral_source, p_turnstile_token_hash, p_ip_hash)` → **`service_role` only**; inserts 1 `inquiries` row (`status='new'`), returns `uuid`.
3. `update_lead_status(p_inquiry_id uuid, p_status inquiry_status, p_internal_notes text default null)` → `super_admin` / `lead_manager` only (`42501`); enforces legal transitions (`new → in_review → contacted → won`; any `→ archived`; `archived → in_review`; `won` terminal except `→ archived`; no skipping; same-status notes-only allowed; illegal ⇒ `23514`); updates row + inserts `audit_logs` (`lead.status`) atomically.
4. `toggle_section_visibility(p_section_id site_section, p_is_visible boolean)` → `super_admin` / `content_editor` only (`42501`); updates `sections_visibility` + inserts `audit_logs` (`section.toggle`) atomically.
5. `update_site_settings(p_key text, p_value jsonb)` → `super_admin` / `content_editor` only (`42501`); updates `site_settings` (validated by `site_settings_locked_keys` CHECK) + inserts `audit_logs` (`settings.update`) atomically.
6. `get_dashboard_metrics()` → `super_admin` / `lead_manager` / `viewer` (`42501`); returns aggregate counts (`inquiries_total`, per-status counts, `by_project_type`, `by_solution_interest`, `analytics_events_total`, `analytics_by_event`) — zero PII.

### 6.2 Four Supabase Edge Functions (Deno, `service_role` server-side)

1. `contact-form-submit` (`POST`):
   - **Shape A (`action: 'request-upload-url'`):** rate-limit check, validate filename/MIME/size (≤ 10 MB), mint signed PUT URL to `attachments/pending/<upload_uuid>/<uuid>-<sanitized>`.
   - **Shape B (submit):** (1) honeypot non-empty → HTTP `200` fake success (no DB insert, no notification); (2) Zod validate → `400 validation_failed`; (3) Turnstile `siteverify` (`challenges.cloudflare.com/turnstile/v0/siteverify`, 5s timeout) → `403 turnstile_failed` (missing token → `400`); (4) rate-limit per `ip_hash` (5/10m, 15/1h) & `email_hash` (3/1h, 10/24h) → `429 rate_limited` + `Retry-After` + `X-RateLimit-*` headers; (5) replay check on `turnstile_token_hash` (24h window) → `409 duplicate_token`; (6) verify `attachment_key` under `pending/` if provided → `400 attachment_invalid`; (7) call `submit_inquiry` RPC; (8) move pending object to `attachments/<inquiry_uuid>/...` and update `attachment_url` server-side; (9) insert `analytics_events` (`contact_flow_submit`, `inquiry_created`, optional `referral_recorded`); (10) best-effort notify `NOTIFY_TO_EMAIL`; (11) return `202 { inquiry_id, status: 'new' }`.
2. `admin-invite-user` (`POST`): requires `super_admin` JWT; invites `content_editor | lead_manager | viewer` (never `super_admin`) via Auth magic link, inserts `profiles` (`invited_by = caller`), audits `user.invite`. Duplicate active email → `409 already_exists`.
3. `csv-export-leads` (`GET`/`POST`): requires `super_admin` or `lead_manager` JWT; streams UTF-8 CSV (max 10,000 rows, else `413`), filename `rozenx-leads-<YYYYMMDD>.csv`, audits `lead.export`.
   - **Exact 16-column order (LOCKED):** `id`, `created_at`, `updated_at`, `full_name`, `email`, `phone`, `company`, `project_type`, `solution_interest`, `budget_range`, `timeline`, `message`, `status`, `source_locale`, `referral_source`, `has_attachment`.
   - **Excluded fields:** `internal_notes`, `turnstile_token_hash`, `ip_hash`, `attachment_url`.
4. `audit-log-writer` (`POST`): accepts `service_role` ONLY (rejects user JWTs with `403`); validates `action` vocabulary (`content.update`, `content.publish`, `content.delete`, `section.toggle`, `lead.status`, `lead.note`, `lead.export`, `user.invite`, `user.suspend`, `user.reactivate`, `user.role_change`, `settings.update`, `media.upload`, `media.delete`, `system.maintenance_toggle`, `audit.retention_purge`) and inserts append-only `audit_logs` row.

---

## 7. Admin CMS & Lead CRM Behavior

- **Shell:** 240px sidebar (64px rail at `md`, Sheet below `lg`), role-filtered with disabled+reason controls (never hidden-only); Access Denied view names signed-in & required roles (no open-redirect `?next=`).
- **Bilingual Editors:** EN/AR tabs with independent `dir`; empty `_ar` shows amber fallback warning (never hard error); `_en` required on publish; length budgets warned (hero ≤ 8w EN / ≤ 7w AR, service/solution card title ≤ 40 chars, SEO title ≤ 60 / description ≤ 160); drag + numeric `sort_order`; ASCII kebab-case unique slugs.
- **Dashboard & CRM:** Polling 30s + focus-refetch for unread `new` counter (no Supabase Realtime in v1) with `aria-live="polite"`. Keyset pagination `(created_at desc, id)` on `inquiries`, `audit_logs`, `analytics_events` (offset forbidden). `content_editor` sees content-variant dashboard (no `get_dashboard_metrics` call, no inquiry counts).

---

## 8. Security Headers & Vercel Deployment (`vercel.json`)

- **Build & Env:** Vite SPA, `npm ci`, `npm run build`, output `dist`, Node `20.x` (`.nvmrc` + `engines.node`), production branch `master`, preview deploys on separate Supabase branch.
  - **Public env (`VITE_*`):** `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_TURNSTILE_SITE_KEY`.
  - **Secret env (Edge Functions / CI only, NEVER `VITE_*`):** `SUPABASE_SERVICE_ROLE_KEY`, `TURNSTILE_SECRET_KEY`, `NOTIFY_TO_EMAIL`, `IP_HASH_SALT`.
- **Rewrites:** `{ "source": "/((?!api/).*)", "destination": "/index.html" }` (`cleanUrls: false`, `trailingSlash: false`).
- **Locked HTTP Headers (specs/06 §10.1/§10.5 authoritative):**
  - `/assets/(.*)` → `Cache-Control: public, max-age=31536000, immutable`
  - `/((?!assets/).*)` →
    - `Cache-Control: public, max-age=0, must-revalidate`
    - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
    - `X-Content-Type-Options: nosniff`
    - `X-Frame-Options: DENY`
    - `Referrer-Policy: strict-origin-when-cross-origin`
    - `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), interest-cohort=()`
    - `Content-Security-Policy: default-src 'self'; script-src 'self' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.supabase.co; font-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co; frame-src https://challenges.cloudflare.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`
- **Edge Function CORS:** `POST, OPTIONS`, allowlist from `ALLOWED_ORIGINS` env (production apex + `www` + project-scoped Vercel previews; never `*`), `Vary: Origin`, `Access-Control-Max-Age: 86400`, no `Access-Control-Allow-Credentials`.

---

## 9. QA Gates & KPIs

- **KPIs:** Inquiry conversion ≥ 2%; median first-response ≤ 24h; 100% bilingual coverage on published content.
- **Lighthouse (public routes, median of 3):** Performance ≥ 90 (mobile & desktop), Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 95.
- **Core Web Vitals (field p75):** LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1.
- **Budgets (CI hard fail):** Initial JS ≤ 260 KB gzipped (revised from 200 KB by Amendment v1.1), Initial CSS ≤ 50 KB, Hero image ≤ 200 KB (AVIF/WebP).
- **Accessibility & Matrix:** WCAG 2.2 AA, `axe-core` zero serious/critical across `en-light`, `en-dark`, `ar-light`, `ar-dark`, viewports `360/768/1024/1440` + edge widths, plus negative security suite `NT-AUTH-01..14` and attachment suite `ATT-01..08`.

---

## 10. Cross-Reference Table

| Contract               | Source                                                                                       |
| ---------------------- | -------------------------------------------------------------------------------------------- |
| RBAC roles (4)         | `meetings/2026-12-08-prj01-website-kickoff.md`, `specs/01 §2.2`, `specs/04 §3.1`, `specs/05` |
| Section IDs (8)        | `meetings/2026-12-08-prj01-website-kickoff.md`, `specs/01 §4`, `specs/02`, `specs/05 A5/A7`  |
| 13 tables & columns    | `meetings/2026-12-08-prj01-website-kickoff.md`, `specs/04 §0.1/§1.2`, `specs/05 A2`          |
| `site_settings` 5 keys | `specs/04 §2.1–§2.2`, `specs/05 A7`                                                          |
| 4 Edge Functions       | `meetings/2026-12-08-prj01-website-kickoff.md`, `specs/04 §5/§11.4`, `specs/06`              |
| 6 RPCs                 | `specs/04 §5/§11.3`, `reviews/08-rebel-adversarial-audit.md` (#9)                            |
| 3 Storage buckets      | `meetings/2026-12-08-prj01-website-kickoff.md`, `specs/04 §4`, `specs/06 §6`                 |
| `inquiry_status` (5)   | `meetings/2026-12-08-prj01-website-kickoff.md`, `specs/04 §1.1/§11.3`, `specs/05 A6`         |
| CSV 16 columns         | `specs/04 §11.4.3`, `specs/05 A6`, `specs/07 CRM-02`                                         |
| 12 Analytics events    | `specs/01 §7.7`, `specs/02 MKT-04`, `specs/04 §1.2`                                          |
| Security headers & CSP | `specs/04 §9.1`, `specs/06 §10.1–§10.5`                                                      |

---

## 11. Open Decisions & Documented Limitations

- **Legal-body storage (`specs/06 §11.1`, `specs/04 §10.11 F2`):** No 14th `legal_pages` table or 6th `site_settings` key is locked yet; until amended, `/privacy` and `/terms` render localized CMS-pending placeholders backed by `seo_metadata` + §11.2/§11.5 outlines and `site_settings.contact_channels.official_email` — never hardcoded legal prose or contact info.
- **MFA (`specs/06 §10.1`):** Recommended for all staff (`super_admin` minimum), mandatory review trigger upon first external `content_editor` invite.
- **AV scanning (`specs/06 §6.3`):** Deferred post-v1; mitigated by MIME allowlist, 10 MB cap, private bucket + short-lived signed URLs.
- **Counsel items (`specs/06 §11.7`):** Governing law/jurisdiction, supervisory authority name, analytics pre-consent trigger, processor DPAs, and MSA Arabic legal review.
- **Competitive benchmarks (`specs/01 §7.2`):** Structural placeholders pending `res-lead-research-analyst` CP-1 enrichment (`specs/01 §7.6–§7.9` research appendix is authored).

---

## Amendment v1.1 — 3D Motion System & Interactive Solution Builder

This amendment extends the public visual motion layer, enriches the `#solutions` showcase without altering any locked database table (13), section ID (8), RBAC role (4), RPC (6), or Edge Function (4) contract, and adjusts the initial JS bundle ceiling accordingly.

### 1. Scroll-Linked 3D Motion System (`LazyMotion` + `domAnimation`)
- **Engine:** `framer-motion` using `<LazyMotion features={domAnimation}>` wrapped with `<MotionConfig reducedMotion="user">` (respecting both OS `prefers-reduced-motion` and persisted `localStorage['rozenx-reduced-motion']`).
- **Effects:**
  - Scroll-linked 3D perspective transforms (`perspective`, `rotateX`, `rotateY`, `useScroll`, `useTransform`) and staggered scroll reveals across the 8 locked Home sections (`hero`, `services`, `solutions`, `process`, `portfolio`, `faq`, `contact`, `footer`).
  - Interactive 3D tilt + pointer-tracked spotlight hover cards on service and solution cards (`transform`/`opacity` GPU-only properties; never animate layout geometry).
  - Interactive glassmorphism navbar adapting backdrop blur/elevation smoothly on scroll.
- **Reduced-Motion & Visibility Invariant:** Under `prefers-reduced-motion: reduce` or `rozenx-reduced-motion="true"`, all 3D perspective, tilt, and translate transforms collapse to instant or opacity-only transitions. Below-the-fold sections remain rendered in the DOM from first paint and **zero sections may ever remain stuck invisible** (`opacity: 0`) regardless of scroll position or observer timing.

### 2. Interactive Solution Builder (Embedded Inside `#solutions`)
- **Placement (No 9th Section):** Embedded directly inside the locked `#solutions` section alongside the published `solutions` showcase — preserving the exact 8 `sections_visibility` IDs (`sections_visibility.solutions = false` hides the entire `#solutions` section including the builder).
- **Interactive Configurator Capabilities:**
  - Visitors select a core solution type (mapped to existing `solutions` / `project_type` keys) and toggle modular client-product feature blocks:
    1. Bilingual EN/AR & RTL
    2. AI assistant *(strictly scoped as a client-product feature option the visitor can request for their own product — public copy must NEVER imply RoZenX's internal operations use AI/virtual agents; Brand Framing Rule §1 stays 100% intact)*
    3. Admin CMS
    4. Automation / WhatsApp
    5. Analytics
    6. Dark / Light Theme
  - A live interactive visual mockup + architecture preview updates in real time in the active locale (`en`/LTR or `ar`/RTL) and theme, displaying an indicative scope and timeline estimate.
- **One-Click `#contact` Handoff:** Clicking the primary CTA (**`"Build This"`** / **`"اطلب هذا التصور"`**) scrolls smoothly to `#contact` and auto-populates `project_type`, `solution_interest`, and a structured configuration summary inside the Smart Contact `message` field (with zero redundant re-entry).

### 3. Revised Performance & Bundle Budget
- **Initial `/` Gzipped JS Budget:** Updated from `≤ 200 KB` to **`≤ 260 KB` gzipped** to accommodate `<LazyMotion features={domAnimation}>` and scroll-linked 3D motion primitives.
- **Mandatory Code-Splitting:**
  - The below-the-fold **Interactive Solution Builder** inside `#solutions` MUST be `React.lazy()` code-split so it loads asynchronously and does not inflate the initial above-the-fold `/` JS chunk.
  - All non-home routes (`/services/:slug`, `/solutions/:slug`, `/privacy`, `/terms`), the entire `/admin/*` graph, `recharts`, and `@fontsource/jetbrains-mono` remain strictly `React.lazy()` code-split away from the public initial bundle.
  - CSS (`≤ 50 KB`), Hero image (`≤ 200 KB`), Lighthouse (`≥ 90` Perf / `≥ 95` A11y/BP/SEO), and CWV (`LCP ≤ 2.5s`, `INP ≤ 200ms`, `CLS ≤ 0.1`) gates remain unchanged.
