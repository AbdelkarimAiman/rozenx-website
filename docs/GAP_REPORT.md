# PRJ-01 Compliance Audit & 5-Wave Execution Plan (`docs/GAP_REPORT.md`)

**Target Repository:** `C:\projects\rozenx-website`  
**Authoritative Master Contract:** `docs/MASTER_BLUEPRINT.md` (13 tables, 4 RBAC roles, 8 section IDs, 6 RPCs, 4 Edge Functions, 5 `site_settings` keys / 44 nested fields, 3 storage buckets, 12 analytics events, 16-column CSV)  
**Granular UX / Security / QA / Audit Basis:** Synthesized from `specs/01–07`, `reviews/08-rebel-adversarial-audit.md`, and `LOVABLE_EXECUTION_PACK.md` (consolidated here so `fcc` needs zero external files)  
**Audit Date:** 2026-12-09

---

## 1. Baseline Build, Typecheck, Test & Lint Status

| Check            | Command                        | Result                                | Observed Findings                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------- | ------------------------------ | ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dependencies     | `npm install`                  | **PASS** (after Windows fix)          | Initial `node_modules` lacked Windows native binding (`@rolldown/binding-win32-x64-msvc`); `npm install` added 31 packages cleanly.                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Production Build | `npm run build` (`vite build`) | **PASS (with budget & target drift)** | Outputs `.output/public` + `.output/server` (Nitro/Cloudflare target via `@lovable.dev/vite-tanstack-config`). Client entry `index-*.js` alone is **674.24 kB (194.16 kB gzip)**, plus `page-shell` (34.85 KB gz), `preload-helper` (27.80 KB gz), `useTranslation` (20.95 KB gz), `public-home` (17.10 KB gz), and `site-content` (6.96 KB gz) — **exceeding the revised `≤ 260 KB` gzipped initial JS budget (Amendment v1.1)**. `@fontsource-variable/inter/wght.css` emits 6 non-Latin `.woff2` subsets (`vietnamese`, `greek-ext`, `cyrillic`, `greek`, `cyrillic-ext`, `latin-ext`). |
| TypeScript       | `npx tsc --noEmit`             | **PASS**                              | 0 errors under `strict: true`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Unit Tests       | `npm test` (`vitest run`)      | **PASS (narrow scope)**               | 3 files / 16 tests (`src/lib/preferences.test.ts`, `src/lib/stage3-rules.test.ts`, `src/test/app-routing.test.tsx`). Zero E2E, RLS, attachment, or admin tests exist.                                                                                                                                                                                                                                                                                                                                                                                             |
| Linter           | `npm run lint` (`eslint .`)    | **FAIL**                              | **7,119 errors / 8 warnings** — `prettier/prettier` CRLF (`Delete ␍`) errors on Windows because `.prettierrc` lacks `endOfLine: "auto"`.                                                                                                                                                                                                                                                                                                                                                                                                                          |

---

## 2. Executive Compliance Matrix

| Stage       | Blueprint Scope                                    | Current State Summary                                                                                                                                                                                                                                                                                                                                                               | Status                             |
| ----------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| **Stage 1** | Theme, i18n, RTL, Fonts, Route Shell               | Built with TanStack Start; **Arabic initial-load flash-of-English**, OKLCH vs HSL token drift, 4px vs 2px focus offset, multi-script Inter bundle, initial JS > 260 KB gz (Amendment v1.1), Nitro/Cloudflare vs Vercel SPA target                                                                                                                                                                    | **Partial (~70%)**                 |
| **Stage 2** | Public Site, Copy, Contact UI, SEO                 | 8 visual sections exist, **but read 100% static `src/lib/site-content.ts`**; Portfolio/Process/FAQ/Header/Footer Nav not DB-driven; `PublicGuard` unmounted; Footer drops legal line when hidden; `site_settings` & `solutions` key drift; `contact-form.tsx` is a non-submitting stub; static `pageHead()`                                                                         | **Partial (~55%)**                 |
| **Stage 3** | Supabase Schema, RLS, Storage, RPCs, Edge Fns      | SQL in `drizzle/migrations/` instead of `supabase/migrations/`; **`0001` broke `sections_visibility` public read & made `media`/`avatars` private**; missing `storage.buckets` DDL; `get_dashboard_metrics()` missing breakdowns; **CSV exports `internal_notes` and omits `has_attachment`**; single-window rate limit using `SUPABASE_SERVICE_ROLE_KEY`; no `supabase/functions/` | **Partial / Non-Compliant (~60%)** |
| **Stage 4** | Admin Auth, CMS Editors, Settings, Users, Audit    | **0% implemented** — `/admin/login` and `/admin/$` render `"Administration is not available yet."`                                                                                                                                                                                                                                                                                  | **Missing (0%)**                   |
| **Stage 5** | Analytics, Lead CRM, CSV, `vercel.json`, Hardening | **~15% implemented** — no `analytics.ts` (12 events), no `/admin` variants, no `/admin/leads`, no `/admin/analytics`, broken CSV columns, **no `vercel.json` / CSP / security headers**, no `NT-AUTH-01..14` / `ATT-01..08` / Lighthouse CI                                                                                                                                         | **Missing (~15%)**                 |

---

## 3. Five Sequential Execution Waves for `fcc`

> **Locked Table Names Reminder (`docs/MASTER_BLUEPRINT.md §4.2`):** Always use exact names — `faqs` (never `faq_items`), `profiles` (never `team_profiles`), `portfolio_items`, `process_steps`, `services`, `solutions`, `nav_links`, `seo_metadata`, `sections_visibility`, `site_settings`, `inquiries`, `audit_logs`, `analytics_events`.

---

### Wave 1 — Tooling, Database Schema, RLS & Security Fixes (Stage 3 Foundation)

**Objective:** Fix baseline Windows/CI tooling, reconcile Drizzle into Supabase migrations, repair broken RLS/bucket policies, lock all 13 tables/triggers/6 RPCs, and harden all 4 backend endpoints before wiring frontend or admin UI.

#### 1.1 Exact Discrepancies & Tasks

1. **Linting, Node Pinning & Env Hygiene (`.prettierrc`, `package.json`, `.nvmrc`, `.env.example`, `roadmap.md`):**
   - Update `.prettierrc` with `"endOfLine": "auto"` (or normalize CRLF) so `npm run lint` passes with 0 errors.
   - Add `.nvmrc` containing `20` and `package.json` `"engines": { "node": ">=20 <21" }`.
   - Create `.env.example` with empty names only: `VITE_SUPABASE_URL=`, `VITE_SUPABASE_ANON_KEY=`, `VITE_TURNSTILE_SITE_KEY=`, `SUPABASE_SERVICE_ROLE_KEY=`, `TURNSTILE_SECRET_KEY=`, `NOTIFY_TO_EMAIL=`, `IP_HASH_SALT=`, `IP_HASH_SALT_NEXT=`, `ALLOWED_ORIGINS=`.
   - Update `src/integrations/supabase/client.ts` (`L53`) and `src/lib/api/http.server.ts` (`L48`) to read `VITE_SUPABASE_ANON_KEY` / `SUPABASE_ANON_KEY` (keep `*_PUBLISHABLE_KEY` only as transitional fallback if Lovable Cloud injects it).
   - Remove hardcoded personal emails (`abcmoon@gmail.com`, `abcmoon2@gmail.com`) from `roadmap.md` (`L17, L23`) to uphold the zero-hardcoded-email rule across the repo.
2. **Reconcile `drizzle/migrations/` → `supabase/migrations/` & Fix `0001` Regressions:**
   - Establish `supabase/migrations/` as the ordered SQL migration directory (retire or mirror `drizzle.config.ts` / empty `drizzle/schema.ts`), structured cleanly (`extensions/enums/helpers` → `profiles/guard` → `site_settings/sections` → `content tables` → `inquiries/audit/analytics` → `indexes/triggers` → `RLS` → `storage buckets/policies` → `6 RPCs` → `seed`).
   - **Revert `drizzle/migrations/0001_tighten_public_read_rules.sql` regressions:**
     - `sections_visibility`: Restore `FOR SELECT TO public USING (true)` so `anon`, `lead_manager`, and `viewer` can read all 8 section rows (blueprint §5: `R all`).
     - `storage.buckets` DDL (currently missing in `0000` & `0001`): Insert the 3 locked buckets:
       - `media`: `public = true`, `file_size_limit = 10485760` (10 MB), `allowed_mime_types = ['image/png','image/jpeg','image/webp','image/avif','image/svg+xml']`. Policies: `select to public`; `for all to authenticated` (`super_admin` or `content_editor`).
       - `attachments`: `public = false`, `file_size_limit = 10485760` (10 MB), `allowed_mime_types = ['application/pdf','image/png','image/jpeg','image/webp','application/zip']`. Policies: no anon policy; `select` (`super_admin`, `lead_manager`); `delete` (`super_admin`).
       - `avatars`: `public = true`, `file_size_limit = 2097152` (2 MB), `allowed_mime_types = ['image/png','image/jpeg','image/webp']`. Policies: `select to public`; owner write `(storage.foldername(name))[1] = auth.uid()::text and current_user_role() is not null`.
   - **Schema, Trigger & RPC Parity Fixes (from `0000_stage3_schema_auth_rls.sql`):**
     - Enforce `not null default ''` on `profiles.full_name`, `inquiries.internal_notes`, and optional localized text columns across `services`, `solutions`, `process_steps`, `portfolio_items`, `faqs`, `nav_links`, `seo_metadata`; add `check (position('@' in email) > 1)` on `profiles.email`; make `audit_logs.target_table` `not null`.
     - Verify `guard_profile_privilege` (`L70–L97`) and `audit_cms_write` (`L122–L153`, attached to all 8 non-RPC tables and excluded from `inquiries` & `sections_visibility` to avoid double-logging) and `REVOKE`s on `site_settings` (`UPDATE`), `sections_visibility` (`UPDATE`), `inquiries` (`INSERT, UPDATE`), `submit_inquiry`, `get_dashboard_metrics`.
     - `submit_inquiry` (`L424`): normalize email with `lower(btrim(p_email))`.
     - `update_site_settings` (`L520`): record `target_id = p_key` (not `v_row.id::text`).
     - `get_dashboard_metrics()` (`L527–L551`): keep `in-body has_any_role(array['super_admin','lead_manager','viewer'])` guard (`42501`), and add **`by_project_type`**, **`by_solution_interest`**, **`analytics_by_locale`**, **`analytics_by_theme`**, and **`unique_sessions_30d`** (for `conversion = inquiries / distinct session_id` vs ≥ 2% target — zero PII).
     - Add `rate_limit_buckets` table + `increment_rate_limit(p_key text, p_window_seconds int)` security-definer RPC (`service_role` only) if using Postgres-backed sliding counters instead of Redis.
   - **Seed Parity Fixes (`0000` `L583–L637`):**
     - `site_settings.site_defaults` (`L586`): fix `tagline_en` / `tagline_ar` to `"We bring your digital dreams to reality."` / `"نحن نجعل أحلامك الرقمية حقيقة."`.
     - `seo_metadata` (`L631–L637`): seed `service:<slug>` (3 rows) and `solution:<slug>` (6 rows) alongside the 6 static keys; also seed a DB trigger or app helper to auto-create `seo_metadata` rows when a new service/solution is published (`specs/07 §13.2`).
     - Migrate hero image (`src/assets/rozenx-studio.webp`) into the `media` bucket and replace `/__l5e/assets-v1/...` (`L583`) with the `media` bucket URL.
3. **Edge Functions / API Hardening (`supabase/functions/{contact-form-submit,admin-invite-user,csv-export-leads,audit-log-writer}/index.ts` & `src/lib/api/*.server.ts`):**
   - Align runtime architecture: create Deno Supabase Edge Functions under `supabase/functions/` matching `MASTER_BLUEPRINT.md §6.2` (and keep `src/lib/api/*.server.ts` aligned if server routes remain during transition, or switch frontend `edge.functions.ts` to `supabase.functions.invoke`).
   - **CORS (`src/lib/api/http.server.ts` + Edge Functions):** Enforce `ALLOWED_ORIGINS` exact-match (`POST, OPTIONS`, `Vary: Origin`, `Access-Control-Max-Age: 86400`, `Access-Control-Expose-Headers: X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After`; never `*`, never `null`, no `Allow-Credentials`).
   - **`contact-form-submit` (`src/lib/api/contact-form-submit.server.ts`, `src/lib/submission-limit.ts`, `src/lib/inquiry-schema.ts`):**
     - Replace `SUPABASE_SERVICE_ROLE_KEY` in `ipHash()` (`http.server.ts` `L42`) with `SHA-256(client_ip + IP_HASH_SALT)` (supporting `IP_HASH_SALT_NEXT` 24h overlap).
     - Enforce exact sequence (`specs/06 §1.2`): (1) Parse + Zod validate (`400 validation_failed` with field paths only — missing/empty `turnstile_token` returns `400`, not `403`); (2) Honeypot non-empty → `200 { ok: true }` (no DB write, no Turnstile call, no email); (3) **4-window rate limit BEFORE Turnstile `siteverify`**: IP `5/10 min` + `15/1h` (`rl:ip:<ip_hash>`) and Email `3/1h` + `10/24h` (`rl:email:<email_hash>`) → `429 rate_limited` + `Retry-After` + `X-RateLimit-*` on every response, without leaking which dimension tripped; (4) Turnstile `siteverify` with `AbortSignal.timeout(5000)` + `hostname`/`action` check → `403 turnstile_failed` (fail closed on timeout); (5) Replay check (`turnstile_token_hash` within 24h) → `409 duplicate_token`; (6) If `attachment_key` present, verify under `pending/`, re-check size `≤ 10 MB` (`413`) and MIME/magic bytes (`415` / `400 attachment_invalid`); (7) Pass `p_attachment_url: input.attachment_key` directly into `submit_inquiry` RPC; (8) Move pending object to `attachments/<inquiry_uuid>/<uuid>-<sanitized>` and update `attachment_url` (keep pending path on move failure for retry); (9) Emit `contact_flow_submit`, `inquiry_created`, optional `referral_recorded` (no PII); (10) Send notification email to `NOTIFY_TO_EMAIL` (best-effort, never drops saved inquiry); (11) Return `202 { inquiry_id, status: 'new' }`.
     - Shape A (`request-upload-url`): rate-limit per `ip_hash` (`ATT-08`), accept `mime` (or `content_type` alias), enforce `≤ 10485760` B (`413`) & MIME allowlist (`415`), mint signed PUT URL (`≤ 15 min` TTL).
   - **`admin-invite-user` (`src/lib/api/admin-invite-user.server.ts`):** Tighten `email` to `max(254)`, `full_name` to `min(1).max(200)`, validate `redirectTo` against `ALLOWED_ORIGINS` (`redirect_urls`), return `201 { user_id, email, role, invite_sent: true }`.
   - **`audit-log-writer` (`src/lib/api/audit-log-writer.server.ts`):** Verify `service_role`-only (`403` on user JWT), validate against all 16 `AUDIT_ACTIONS` (`src/lib/audit-actions.ts`), enforce CORS.

#### 1.2 Wave 1 Pass/Fail Acceptance Checks

- [ ] `npm run lint` passes with **0 errors**.
- [ ] `supabase/migrations/` applies cleanly on a fresh DB; `sections_visibility` allows `anon` read on all 8 rows; `media` and `avatars` buckets are `public = true` (`10 MB` / `2 MB`) and `attachments` is `public = false` (`10 MB`).
- [ ] `get_dashboard_metrics()` returns `by_project_type`, `by_solution_interest`, `analytics_by_locale`, `analytics_by_theme`, and `unique_sessions_30d`, and rejects `anon`/`content_editor` with `42501`.
- [ ] `contact-form-submit` enforces honeypot (`200` fake success), missing token (`400`), bad token (`403`), replay (`409`), 4-window rate limits (`429` + headers), `IP_HASH_SALT`, `NOTIFY_TO_EMAIL`, and returns `202 { inquiry_id, status: 'new' }`.

---

### Wave 2A — Live Public Site, Bilingual UX, Smart Contact Flow & 3D Scroll Motion (Stages 1 & 2A)

**Objective:** Eliminate the Arabic flash-of-English, replace all static `site-content.ts` reads with live Supabase queries, wire the full Smart Contact Flow, implement the Amendment v1.1 3D Scroll Motion System across all 8 sections, and enforce specs `01`–`08` UX/copy/SEO/a11y parity.

#### 2A.1 Exact Discrepancies & Tasks

1. **Fix Initial Arabic Flash-of-English (`src/components/rozenx/provider.tsx`, `src/lib/i18n/index.ts`, `src/routes/__root.tsx`):**
   - Read persisted/browser locale synchronously on client initialization (`typeof window !== 'undefined' ? resolveLocale(safeGet('rozenx-locale'), navigator.language) : 'en'`, or from `document.documentElement.lang` set by `public/theme-init.js`) inside lazy `useState(() => ...)` initializers in `RozenxProvider` (`provider.tsx` `L10–L12`).
   - Pass `initialLocale` into `createI18n(initialLocale)` (`src/lib/i18n/index.ts` `L5–L10`) so `i18next` initializes with `lng: initialLocale` before first JSX render — eliminating English flash inside an RTL page on load.
   - Ensure `useEffect` in `provider.tsx` syncs `dir`, `lang`, `.dark`, and `data-reduced-motion` without hydration warnings.
2. **Design Tokens, Focus Ring & RTL Details (`src/styles.css`, `src/components/rozenx/shell.tsx`):**
   - Reconcile `:root` and `.dark` CSS variables in `src/styles.css` (`L41–L100`) to the locked HSL values (`MASTER_BLUEPRINT.md §2.1`) or verify exact perceptual color + WCAG 2.2 AA contrast across all `specs/03 §15.2` token pairs (`--foreground/--background`, `--card-foreground/--card`, `--muted-foreground`, `--primary-foreground/--primary`, `--accent-foreground/--accent`, `--destructive-foreground/--destructive`, `--ring`, `--chart-1..5`).
   - Change `:focus-visible` `outline-offset` in `src/styles.css` (`L109`) from `4px` to **`2px`** (`specs/03 §15.3`: 2px ring, 2px offset).
   - Import `@fontsource-variable/inter` Latin subset only (stop bundling Cyrillic/Greek/Vietnamese `.woff2` files).
   - Verify `Intl` number/date formatting (`en-US` and `ar-EG-u-nu-latn` for Western digits in AR per `specs/03 §5.3`).
3. **3D Scroll Motion System (`src/components/rozenx/reveal.tsx`, `src/components/rozenx/shell.tsx`, `src/components/rozenx/public-home.tsx`, `src/styles.css`):**
   - Wrap public motion root in `framer-motion` `<LazyMotion features={domAnimation}>` + `<MotionConfig reducedMotion="user">` (honoring both OS `prefers-reduced-motion` and persisted `rozenx-reduced-motion`).
   - Implement scroll-linked 3D perspective (`perspective`, `rotateX`/`rotateY`, `useScroll`, `useTransform`), staggered scroll reveals across the 8 locked sections, 3D tilt + pointer-tracked spotlight hover cards on service/solution cards (`transform`/`opacity` only), and an interactive glassmorphism header adapting smoothly on scroll.
   - **Reduced-Motion & Visibility Safety:** Collapse all 3D/tilt/translate transforms under reduced motion and guarantee **zero sections ever remain stuck invisible** (`opacity: 0`) regardless of viewport or scroll speed.
4. **Live Supabase Public Queries (`src/config/env.ts`, `src/services/*`, `src/queries/*`, `src/lib/site-content.ts`):**
   - Create `src/config/env.ts` as the sole reader of `import.meta.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_TURNSTILE_SITE_KEY`).
   - Fix `src/lib/site-content.ts` fallback/type shapes:
     - `contact_channels` (`L39`): add `whatsapp_number` (11 keys total).
     - `site_defaults` (`L41`): replace non-locked keys with exact 7 keys (`site_name_en`, `site_name_ar`, `tagline_en`, `tagline_ar`, `default_locale`, `default_theme`, `twitter_handle`).
     - `Offering` (`L8–L15`): add `id`, `icon`, `cta_label_en`, `cta_label_ar`, and `pitch_en`/`pitch_ar` for `solutions` (avoiding `summary_en` mismatch on `solutions`).
   - Create typed services & React Query hooks (`staleTime: 300_000` for public content, locale applied in `select` via `localizedField()`, never in the query key so EN↔AR switch requires zero refetch):
     - `src/services/settings.service.ts` + `src/queries/use-site-settings.ts` (`get_site_settings` RPC)
     - `src/services/sections.service.ts` + `src/queries/use-sections-visibility.ts` (`sections_visibility`)
     - `src/services/{services,solutions,process,portfolio,faqs,nav,seo}.service.ts` + `src/queries/use-*.ts`
   - Wire live queries across:
     - `src/components/rozenx/public-home.tsx`: render all 8 sections (`hero`, `services`, `solutions`, `process`, `portfolio`, `faq`, `contact`, `footer`) from live Supabase hooks. Render published `portfolio_items` (`cover_image_url`, `client_en/ar`, `summary_en/ar`, `tags`, lazy lightbox) when count > 0, and `portfolioEmpty` when 0.
     - `src/components/rozenx/shell.tsx`: drive Header (`L12, L18`) and Footer (`L29–L36`) from `useNavLinks('header' | 'footer')`. When `sections_visibility.footer = false`, hide the rich footer columns while keeping the minimal copyright/legal line rendered (`MASTER_BLUEPRINT.md §3`).
     - `src/components/rozenx/detail-page.tsx` & `src/routes/{services,solutions}.$slug.tsx`: fetch live published row by `slug` (`notFound()` on unpublished/missing slug); render `cta_label_en/ar` fallback to defaults; fix `solutions.$slug.tsx` (`L5`) to read `pitch_en` instead of `summary_en`.
     - `src/routes/__root.tsx`: mount `PublicGuard` (`src/components/rozenx/maintenance.tsx`) reading live `site_settings.maintenance` so enabling maintenance displays `maintenance.message_en/ar` on public routes while `/admin/*` stays accessible.
     - `src/components/rozenx/legal-page.tsx`: read dynamic `official_email` from live `useSiteSettings('contact_channels')`.
5. **Dynamic SEO Metadata & JSON-LD (`src/lib/seo.ts`, `src/components/rozenx/page-shell.tsx`, `src/routes/*`):**
   - Drive `<title>`, `<meta name="description">`, `og:title`, `og:description`, `og:type` (`website` | `article` | `object`), `og:site_name` (`RoZenX`), `og:locale` (`en_US` | `ar_SA`), `og:image` (`seo_metadata.og_image_url` fallback `brand_assets.og_default_image_url`), `twitter:card` (`summary_large_image`), `twitter:site` (dynamic `site_defaults.twitter_handle`), self-referential `canonical`, and `hreflang` (`en`, `ar`, `x-default` — no `/ar/` path segments) from `seo_metadata` + `site_settings`.
   - Inject Schema.org JSON-LD (`Organization`, `Service`, `FAQPage`, `BreadcrumbList`) dynamically from CMS data (never hardcoded; zero AI/virtual-agent hints).
6. **End-to-End Smart Contact Flow (`src/components/rozenx/contact-form.tsx`, `src/lib/contact-validation.ts`):**
   - Replace `validateContact()` with Zod `inquirySubmissionSchema` (`src/lib/inquiry-schema.ts`) for unified client/server errors linked via `aria-describedby`, `aria-invalid`, and `aria-live`. Mark required fields in text + `aria-required="true"`.
   - Render real Cloudflare Turnstile widget (`VITE_TURNSTILE_SITE_KEY`, keyboard-accessible with accessible name `"Verify you're human"` / `"تحقق من أنك إنسان"`).
   - Add `<input type="file">` accepting `.pdf,.png,.jpg,.jpeg,.webp,.zip` (`≤ 10 MB`) executing Shape A (`request-upload-url` → `PUT` to signed URL) to populate `attachment_key`, alongside optional URL input/guidance.
   - Wire submit to `POST` `contact-form-submit` (`attachment_key`, `source_locale`, `honeypot`, `turnstile_token`, all 11 inquiry fields), preventing double-submit while pending, clearing form + showing thank-you state on `202`, retaining inputs on errors, and showing localized `429` rate-limit / `403` Turnstile / `400` validation copy.
   - Drive `contactLinks()` from live `useSiteSettings('contact_channels')` (including `whatsapp_number` / `whatsapp_url`, `show_*` toggles).

#### 2A.2 Wave 2A Pass/Fail Acceptance Checks

- [ ] First load with `localStorage['rozenx-locale'] = 'ar'` (or Arabic browser language) renders Arabic copy + `dir="rtl"` immediately with **zero English flash**.
- [ ] 3D Scroll Motion System (`LazyMotion` + `domAnimation`, `useScroll`/`useTransform`, 3D tilt + spotlight cards, glassmorphism navbar) runs smoothly at 60fps; enabling `prefers-reduced-motion` or `rozenx-reduced-motion` collapses 3D transforms cleanly with **zero sections stuck invisible**.
- [ ] Toggling any of the 8 `sections_visibility` rows or editing `services` / `solutions` / `process_steps` / `portfolio_items` / `faqs` / `nav_links` / `seo_metadata` / `site_settings` in Supabase updates the public DOM without code changes; hiding `footer` preserves the minimal legal line; enabling `maintenance` gates public routes only.
- [ ] Smart Contact Flow completes Shape A attachment upload (`≤ 10 MB`) + Turnstile verification + Shape B `202` submit into `inquiries`, pre-filling `project_type` and `solution_interest` from `/services/:slug` and `/solutions/:slug` CTAs.
- [ ] Zero hardcoded emails, phones, social URLs, or AI/virtual-agent hints in RoZenX framing across all public routes and SEO output.

---

### Wave 2B — Interactive Solution Builder Inside `#solutions` (Stage 2B)

**Objective:** Build the code-split Interactive Solution Builder embedded directly inside `#solutions` (no 9th section ID) with live visual mockup + architecture preview, EN/AR RTL parity, and one-click `#contact` pre-fill handoff.

#### 2B.1 Exact Discrepancies & Tasks

1. **Lazy-Loaded Component Inside `#solutions` (`src/components/rozenx/solution-builder.tsx`, `src/components/rozenx/public-home.tsx`):**
   - Load via `React.lazy(() => import('./solution-builder'))` wrapped in `<Suspense fallback={<Skeleton ... />}>` inside the `#solutions` section of `public-home.tsx` so it never inflates initial `/` JS above `260 KB` gz and remains gated by `sections_visibility.solutions` (no 9th section ID).
2. **Configurator State & 6 Modular Feature Toggles:**
   - Core solution selector mapped to the 6 locked solution concepts/types (`sme-ops-dashboard`/`dashboard`, `startup-mvp-blueprint`/`mvp`, `lead-crm-hub`/`crm`, `bilingual-marketing-cms`/`website`, `automation-workflow-pack`/`automation`, `personal-brand-studio`/`brand`).
   - 6 modular feature toggles (each with accessible `Switch`/toggle semantics, keyboard focus ring, and full EN + AR labels):
     1. `Bilingual EN/AR & RTL` / `ثنائي اللغة (AR/EN) ودعم RTL`
     2. `AI Assistant` / `مساعد ذكي للمنتج` *(strictly framed as an optional client-product capability module the visitor configures for their own build — never implying RoZenX's internal operations use AI/virtual agents)*
     3. `Admin CMS` / `لوحة تحكم وإدارة محتوى`
     4. `Automation & WhatsApp` / `الأتمتة وربط واتساب`
     5. `Analytics` / `التحليلات ولوحات الأداء`
     6. `Dark / Light Theme` / `الوضع الداكن والفاتح`
3. **Live Interactive Visual Mockup + Architecture Preview:**
   - Renders a real-time interactive visual mockup + architecture layer preview reflecting the chosen solution type and active feature toggles in both `en` (LTR) and `ar` (RTL) and in Dark/Light themes, accompanied by an indicative scope & timeline summary (clearly labeled illustrative, no binding pricing/SLA).
4. **One-Click `#contact` Handoff (`"Build This"` / `"اطلب هذا التصور"`):**
   - Clicking **`"Build This"`** (EN) / **`"اطلب هذا التصور"`** (AR) smoothly scrolls to `#contact` (respecting `prefers-reduced-motion`) and auto-populates `project_type`, `solution_interest`, and a clean, localized structured configuration summary inside `ContactForm`'s `message` field (`src/components/rozenx/contact-form.tsx`).

#### 2B.2 Wave 2B Pass/Fail Acceptance Checks

- [ ] Interactive Solution Builder renders inside `#solutions` (zero 9th section ID added; hidden completely when `sections_visibility.solutions = false`).
- [ ] Bundle inspection confirms `solution-builder` is emitted as an async `React.lazy()` chunk and excluded from the initial `/` entry chunk.
- [ ] All 6 feature toggles and solution types update the live mockup, architecture preview, and indicative scope/timeline immediately in both `en` (LTR) and `ar` (RTL) and Dark/Light themes with zero layout overflow at `360px` RTL.
- [ ] Clicking `"Build This"` / `"اطلب هذا التصور"` scrolls to `#contact` and accurately populates `project_type`, `solution_interest`, and the structured `message` summary without clobbering manual edits unexpectedly or introducing AI hints about RoZenX's internal team.

---

### Wave 3 — Admin Authentication, RBAC & Content CMS (Stage 4A)

**Objective:** Replace the `/admin/login` and `/admin/$` placeholders with authenticated, role-gated `/admin/*` routing and complete bilingual CRUD editors for all CMS tables and users/audit logs.

#### 3.1 Exact Discrepancies & Tasks

1. **Admin Login, Guards & Shell (`src/routes/admin.login.tsx`, `src/routes/admin.$.tsx`, `src/components/admin/*`):**
   - **`/admin/login` (`src/routes/admin.login.tsx`):** Standalone centered card (no sidebar) with logo, email, password (show/hide toggle), submit, footer note `"Access is granted by a RoZenX administrator"`, **zero sign-up link**. Calls `supabase.auth.signInWithPassword`. Generic error `"Email or password is incorrect"` (`aria-live="assertive"`), rate-limit copy, and immediate `signOut()` + `"This account has been suspended"` if `profiles.is_active === false`. Already-authenticated visits redirect to role landing (`super_admin`/`lead_manager` → `/admin`, `content_editor` → `/admin`, `viewer` → `/admin/analytics`).
   - **Guards (`RequireAuth`, `RequireRole`, `AccessDenied`):**
     - `RequireAuth` fetches session + `profiles` row (`['session-profile']`). On `401` mid-session → `signOut()`, `queryClient.clear()`, redirect to `/admin/login` with `"Your session expired — signed-in changes were not saved"`.
     - `RequireRole` renders an accessible in-shell 403 **`AccessDenied`** panel naming the signed-in role and required role(s); never blank, no redirect loops, never echo `?next=` open-redirect targets.
   - **`AdminShell` (`src/components/admin/admin-shell.tsx`):**
     - 240px sidebar collapsing to 64px icon rail at `md` and logical-start `Sheet` below `lg`; dense `text-sm` layout; sticky table headers; `ConfirmDialog` for destructive actions; dirty-form navigation confirm guard.
     - Sidebar groups (role-filtered): `Dashboard` · `Content` (`Hero`, `Services`, `Solutions`, `Process`, `Portfolio`, `FAQ`, `Navigation`, `SEO`, `Sections`) · `Leads` · `Analytics` · `Users*` · `Audit*` · `Settings` · `Profile` · `Logout` (`*super_admin` only).
     - Topbar: logical breadcrumb, role-aware command search (`viewer` never sees inquiry subjects), theme toggle, independent admin UI locale toggle (`EN`/`AR`), user menu.
     - **No hidden-only controls (`specs/05 §A1`):** `lead_manager` and `viewer` can open `/admin/content/*` read-only with all inputs disabled + lock icon + reason tooltip.
2. **All 9 Content Editors (`/admin/content/*` → `src/features/admin/content-*.tsx`):**
   - **Shared Bilingual Pattern (`src/components/admin/bilingual-field.tsx`):** EN/AR tabs with independent `dir="ltr"` / `dir="rtl"`, parity dot (empty `_ar` shows amber `"AR missing — public site falls back to EN"` warning, never hard error; empty `_en` on publish = inline error), live word/char length counters (Hero ≤ 8w EN / ≤ 7w AR; card title ≤ 40 chars; SEO title ≤ 60 / desc ≤ 160), list + editor two-column layout on `lg+`, drag-handle + numeric `sort_order` input (keyboard parity), `is_published`/`is_visible` switch with persistent `"Unpublished"` amber banner, ASCII kebab-case unique slug validation (`23505` → inline error), `media` bucket upload (`≤ 10 MB`, mandatory `alt_en`/`alt_ar`), and sticky Save/Discard bar.
   - **9 Routes Mapped 1:1 to Locked Tables:**
     1. `/admin/content/hero` → `site_settings` (`key='hero'`, 17 fields) + live `xl` preview pane, saving via `update_site_settings` RPC.
     2. `/admin/content/services` → `services` (`title_en/ar`, `summary_en/ar`, `description_en/ar`, `highlights_en/ar`, `cta_label_en/ar`, `icon` lucide picker, `slug`, `sort_order`, `is_published`).
     3. `/admin/content/solutions` → `solutions` (`title_en/ar`, `pitch_en/ar`, `highlights_en/ar`, `cta_label_en/ar`, `slug`, `sort_order`, `is_published`).
     4. `/admin/content/process` → `process_steps` (`step_number` synced with drag + `sort_order`, `title_en/ar`, `description_en/ar`, `icon`).
     5. `/admin/content/portfolio` → `portfolio_items` (`title_en/ar`, `client_en/ar`, `summary_en/ar`, `cover_image_url`, `gallery`, `tags`, `slug`, `sort_order`, `is_published`).
     6. `/admin/content/faq` → `faqs` (`question_en/ar`, `answer_en/ar`, `sort_order`, `is_published`).
     7. `/admin/content/navigation` → `nav_links` (`Header` / `Footer` tabs, `label_en/ar`, `href`, `sort_order`, `is_visible`, confirm dialog when disabling last visible link of a location).
     8. `/admin/content/seo` → `seo_metadata` (6 static keys + `service:<slug>` / `solution:<slug>`; single home for all SEO fields; fallback hints to `brand_assets.og_default_image_url`).
     9. `/admin/content/sections` → `sections_visibility` (8 locked IDs in fixed order; switch calls **`toggle_section_visibility` RPC** — optimistic UI forbidden, snap-back + error toast on failure; inline warning when disabling `contact`).
   - Note: `DELETE` buttons on content rows are enabled **only** for `super_admin` (disabled with lock reason for `content_editor`, matching RLS).
3. **Users & Roles (`/admin/users`), Own Profile (`/admin/profile`) & Audit Viewer (`/admin/audit`):**
   - `/admin/users` (`super_admin` only) → `profiles`: search/filter, invite dialog calling `admin-invite-user` Edge Function (`content_editor | lead_manager | viewer`; `409` duplicate email inline error), role select + `ConfirmDialog`, suspend/reactivate + `ConfirmDialog`, UI-mirrored `self-demote`/`self-suspend` and `last-super-admin` disabled-with-reason guards.
   - `/admin/profile` (all active roles) → own `full_name` update + `avatars` bucket upload (`≤ 2 MB`, path `avatars/<uid>/...`), read-only email/role.
   - `/admin/audit` (`super_admin` only) → `audit_logs`: read-only DataTable, **keyset pagination** `(created_at desc, id)`, filters (actor, action vocabulary, target_table, date range), expandable `dir="ltr"` JSON diff, zero edit/delete/export buttons.

#### 3.2 Wave 3 Pass/Fail Acceptance Checks

- [ ] All 4 roles (`super_admin`, `content_editor`, `lead_manager`, `viewer`) land on their designated route after sign-in; suspended users (`is_active=false`) are signed out immediately and blocked by RLS.
- [ ] `content_editor` can create/edit/publish across all 9 editors and toggle sections via `toggle_section_visibility`, cannot `DELETE` rows, and sees `AccessDenied` on `/admin/leads`, `/admin/analytics`, `/admin/users`, and `/admin/audit`.
- [ ] `lead_manager` and `viewer` see `/admin/content/*` as read-only (disabled+reason controls, no hidden-only gaps).
- [ ] Every CMS write and user invite/role/suspend action creates a corresponding `audit_logs` entry visible in `/admin/audit`.

---

### Wave 4 — Dynamic `site_settings` & Lead CRM Workflow (Stage 4B)

**Objective:** Implement the 4-tab global `site_settings` control panel (completing all 5 JSON keys / 44 nested fields) and build the Lead CRM pipeline with atomic status transitions and private signed-URL attachments.

#### 4.1 Exact Discrepancies & Tasks

1. **Dynamic `site_settings` Panel (`/admin/settings` → `src/features/admin/settings.page.tsx`):**
   - Tabbed editor for the remaining 4 locked keys (with `/admin/content/hero` in Wave 3 covering `hero`'s 17 fields — total **5 keys / 44 nested fields**), saving exclusively via **`update_site_settings` RPC**:
     - **Tab 1 — Contact Channels (`contact_channels`, 11 fields):** `official_email` (email-validated), `whatsapp_number` (`+` digits, no spaces), `whatsapp_url` (read-only auto-derived `https://wa.me/<digits>`), `linkedin_url`, `x_url`, `calendly_url`, plus 5 toggles (`show_official_email`, `show_whatsapp`, `show_linkedin`, `show_x`, `show_calendly`) with empty-value + toggle-on warning.
     - **Tab 2 — Brand Assets (`brand_assets`, 6 fields):** `logo_light_url`, `logo_dark_url` (light/dark chip previews, `media` bucket upload), `logo_alt_en`, `logo_alt_ar`, `favicon_url`, `og_default_image_url` (1200×630 guidance).
     - **Tab 3 — Site Defaults (`site_defaults`, 7 fields):** `site_name_en`, `site_name_ar`, `tagline_en`, `tagline_ar`, `default_locale` (`en | ar`), `default_theme` (`system | light | dark`), `twitter_handle` (`@handle` or null). Includes helper note: applies to first-time visitors only.
     - **Tab 4 — Maintenance (`maintenance`, 3 fields):** `is_enabled` switch gated behind a **strong `ConfirmDialog`** (`"Public pages will show this message instead of content. Admin stays reachable."`), `message_en`, `message_ar`.
   - Invalidate `['site-settings']` on save so public header/footer/contact channels/SEO/maintenance update immediately without a redeploy.
2. **Lead CRM (`/admin/leads` & `/admin/leads/:id` → `src/features/admin/leads.page.tsx`):**
   - **Access:** `super_admin` and `lead_manager` only (`content_editor` and `viewer` get `AccessDenied`).
   - **List DataTable:** Columns: Received (`created_at`), Name (`full_name`), Company, Project type, Solution interest, Budget, Timeline, `StatusBadge` (text + icon + color), Locale (`source_locale`). **Keyset pagination** on `(created_at desc, id)` (offset forbidden). Filters: 5 locked statuses multi-select (`new`, `in_review`, `contacted`, `won`, `archived`), date range, search (name/company/email/message), `project_type`, `has_attachment`. Sticky header, card-scoped horizontal scroll (`tabindex=0`).
   - **Detail Sheet / Mobile Full Page (`/admin/leads/:id`):**
     1. **Inquirer:** `full_name`, `email` (`mailto:` + copy button), `phone` (`tel:` + copy button), `company`.
     2. **Inquiry:** `project_type`, `solution_interest`, `budget_range`, `timeline`, `source_locale`, `referral_source`, `message`, `created_at`.
     3. **Attachment:** If `attachment_url` present, `"View attachment"` button mints a fresh short-lived signed GET URL (`TTL ≤ 15 min`) from private `attachments` bucket on each click (never stored public URL).
     4. **Pipeline & Internal Notes:** Select restricted strictly to legal next states (`new → in_review → contacted → won`, any `→ archived`, `archived → in_review`, `won → archived` only; no skipping) + staff-only `internal_notes` textarea, saved atomically via **`update_lead_status` RPC** (maps `23514` to localized invalid-transition error).
     5. **Activity Timeline:** Read-only `audit_logs` entries for `target_table='inquiries'`, `target_id=inquiry.id`.
   - **Bulk Actions:** Multi-select rows → bulk status transition calling `update_lead_status` per row and reporting per-row failures in summary toast (never silent skip).

#### 4.2 Wave 4 Pass/Fail Acceptance Checks

- [ ] All 5 `site_settings` keys (44 nested fields) save via `update_site_settings` RPC, validate against `site_settings_locked_keys` DB CHECK, and hydrate live onto the public site (contact channels, WhatsApp URL, brand logos, maintenance gate).
- [ ] `lead_manager` and `super_admin` can paginate, filter, inspect attachments via `≤ 15 min` signed GET URLs, and transition leads along `new → in_review → contacted → won` (`any → archived`, `archived → in_review`) with atomic `internal_notes` and `audit_logs` rows.
- [ ] Illegal transitions (e.g., `new → won`, `won → in_review`, `archived → contacted`) are impossible in the UI select and rejected with SQLSTATE `23514` on direct RPC call.

---

### Wave 5 — Analytics, Secure CSV Export, Bundle Budget & Vercel Hardening (Stage 5)

**Objective:** Implement all 12 locked analytics events + dashboards, ship the compliant 16-column CSV export, switch/configure Vercel SPA deployment with normative CSP/security headers, meet the revised `≤ 260 KB` gzipped initial JS budget (Amendment v1.1), and verify the full Rebel Audit & QA suite.

#### 5.1 Exact Discrepancies & Tasks

1. **Analytics Telemetry & Role Dashboards (`src/lib/analytics.ts`, `src/features/admin/{dashboard,analytics}.page.tsx`):**
   - Create `src/lib/analytics.ts`: fire-and-forget batched inserts (flushed on `visibilitychange`/`beforeunload` via `sendBeacon`/keepalive `fetch`) using `sessionStorage` random UUID (`session_id`, no PII) for the 8 client events: `page_view`, `section_view` (IntersectionObserver on the 8 section IDs), `cta_click`, `form_start`, `form_submit`, `language_switch`, `theme_switch`, `contact_flow_start`.
   - Server/CRM events: verify `contact_flow_submit`, `inquiry_created`, `referral_recorded` in `contact-form-submit`, and emit `lead_status_changed` when `update_lead_status` succeeds. Total = **12 locked events**.
   - **Role-Shaped Dashboard (`/admin`):**
     - `super_admin` / `lead_manager`: 4 `StatCard`s from `get_dashboard_metrics` (`new`, `in_review`, `contacted`, `won` linking to pre-filtered `/admin/leads`) + latest 5 inquiries + quick content summary + **30s polling + window-focus refetch** (no Realtime in v1) with `aria-live="polite"` unread announcement.
     - `viewer`: read-only StatCards (disabled+reason on drill) + 30d analytics summary; zero inquiry names.
     - `content_editor`: content-only variant (8 section toggles summary, recently updated content, `_ar` missing coverage count) — zero `get_dashboard_metrics` calls, zero inquiry counts.
   - **Analytics Page (`/admin/analytics` — `super_admin`, `lead_manager`, `viewer`; `content_editor` → `AccessDenied`):**
     - Exclusively consumes `get_dashboard_metrics` aggregates (zero raw `analytics_events` rows or `session_id`s).
     - StatCards (views, inquiries, conversion = `inquiries / unique sessions` vs ≥ 2% target, unread `new`), lazy-loaded `recharts` 7/30/90d trend chart (`--chart-1..5` + patterns/labels, never color-only), breakdowns (`project_type`, `solution_interest`, `locale`, `theme`), collapsible 12-event reference, zero export button.
2. **Secure 16-Column CSV Export (`src/lib/leads-csv.ts`, `src/lib/api/csv-export-leads.server.ts`, `supabase/functions/csv-export-leads`):**
   - Enforce **exact 16-column order**: `id, created_at, updated_at, full_name, email, phone, company, project_type, solution_interest, budget_range, timeline, message, status, source_locale, referral_source, has_attachment`.
   - **Strictly strip** `internal_notes`, `turnstile_token_hash`, `ip_hash`, `attachment_url` (never selected into CSV rows; only `has_attachment` boolean derived).
   - Enforce `rozenx-leads-<YYYYMMDD>.csv` filename, `10,000`-row cap (`413 export_too_large`), filter parity with `/admin/leads`, and `lead.export` audit row. Wire `/admin/leads` `"Export CSV"` ConfirmDialog + progress/retry UX.
3. **Vite/Vercel Deployment, Security Headers & Bundle Optimization (`vercel.json`, `vite.config.ts`, `package.json`):**
   - **Build target alignment:** Reconcile `vite.config.ts` (`@lovable.dev/vite-tanstack-config` Nitro/Cloudflare worker) to output a clean **Vercel Vite SPA** (`dist/`, `react-router-dom` v6) — or configure Vercel adapter so `vercel.json` governs all responses and zero Nitro `_headers` override occurs.
   - **Create root `vercel.json`:**
     - `"framework": "vite"`, `"installCommand": "npm ci"`, `"buildCommand": "npm run build"`, `"outputDirectory": "dist"`, `"cleanUrls": false`, `"trailingSlash": false`, `"rewrites": [{ "source": "/((?!api/).*)", "destination": "/index.html" }]`.
     - `/assets/(.*)` → `Cache-Control: public, max-age=31536000, immutable`.
     - `/((?!assets/).*)` →
       - `Cache-Control: public, max-age=0, must-revalidate`
       - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
       - `X-Content-Type-Options: nosniff`
       - `X-Frame-Options: DENY`
       - `Referrer-Policy: strict-origin-when-cross-origin`
       - `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), interest-cohort=()`
       - `Content-Security-Policy: default-src 'self'; script-src 'self' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.supabase.co; font-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co; frame-src https://challenges.cloudflare.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`
   - **Bundle Budget (`≤ 260 KB` gzipped initial JS per Amendment v1.1, `≤ 50 KB` CSS, `≤ 200 KB` hero image):**
     - Lazy-load the below-the-fold **Interactive Solution Builder** (`React.lazy()`), every non-home route, all `/admin/*` chunks (`recharts`, `@fontsource/jetbrains-mono`, admin editors), AR i18n bundle on switch, and gallery lightbox; configure vendor `manualChunks` (`react`, `router`, `framer-motion`, `supabase`) so `/` initial JS stays `≤ 260 KB` gzipped (accommodating `LazyMotion` + `domAnimation`).
4. **Final Rebel Audit (`08`) & QA Gate Sign-Off Checklist (execute & verify before release):**
   - [ ] **13-Table / 4-Role / 6-RPC / 4-EF / 3-Bucket Parity:** Policy dump (`pg_policies`, grants, buckets) matches `docs/MASTER_BLUEPRINT.md` 1:1 (including 8 locked section IDs — no 9th section added by Interactive Solution Builder).
   - [ ] **Negative Security Suite (`NT-AUTH-01..14` + `ATT-01..08`):** Direct API proofs for `anon`, `super_admin` (×2), `content_editor`, `lead_manager`, `viewer`, and `suspended` user (`is_active=false`) all green; `submit_inquiry` unreachable by browser keys; `audit-log-writer` rejects user JWTs (`403`); CSV excludes `internal_notes`/hashes/paths.
   - [ ] **CSP & Secret Hygiene:** Zero console CSP violations on `/`, contact submit (with Turnstile), and `/admin/*`; zero `SUPABASE_SERVICE_ROLE_KEY`, `TURNSTILE_SECRET_KEY`, `NOTIFY_TO_EMAIL`, or `IP_HASH_SALT` in `dist/` or `VITE_*` env.
   - [ ] **Performance & Accessibility Matrix:** Initial `/` JS `≤ 260 KB` gz (`Interactive Solution Builder` and `/admin` + `recharts` confirmed in separate lazy chunks); Lighthouse median-of-3 ≥ 90 Perf and ≥ 95 A11y/BP/SEO on `/`, `/services/:slug`, `/solutions/:slug`, `/privacy`, `/terms` (EN & AR); `axe-core` zero serious/critical across `en/ar × light/dark × 360/768/1024/1440`; zero horizontal overflow at `360px` RTL; zero sections stuck invisible under `prefers-reduced-motion`; visual snapshots clean.
   - [ ] **Brand & Dynamic Content Sign-Off:** Zero AI/virtual-agent mentions or hints about RoZenX's internal operations in any public UI/SEO/JSON-LD (builder `"AI Assistant"` toggle scoped strictly as a client-product capability); zero hardcoded emails, phone numbers, or social handles anywhere in code or config.
