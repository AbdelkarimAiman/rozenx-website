# RoZenX Stage 1

- [x] Theme tokens, self-hosted fonts, and pre-paint preferences
- [x] EN/AR chrome and RTL
- [x] Shared navigation, footer, and eight ordered home placeholders
- [x] Service, solution, legal, and admin route shells
- [x] Accessibility, preference tests, and desktop/mobile verification

# RoZenX Stage 2 (visual)

- [x] Stylesheet loads again (font import pointed at a file that exists)
- [x] Eight home sections styled for light/dark, EN/AR, desktop/mobile

# RoZenX Stage 3 (backend: schema, sign-in, access rules)

Spec: uploaded "Stage 3 — Supabase Schema / Auth / RLS". Edge Functions in the spec are built as server routes (this stack has no Deno edge functions); migrations live in drizzle/migrations.

- [x] Managed Cloud / Supabase backend enabled
- [x] Migration: enums, 13 tables, helpers, triggers, RLS, revokes, storage policies, 6 RPCs, seed from Stage 2 fixtures (roles on profiles, user's choice)
- [x] Buckets media / attachments / avatars with size and type caps
- [ ] media and avatars must be public per the blueprint, but the workspace blocks public buckets; they are private for now — waits on the user allowing public buckets
- [x] First super admin profile for project owners (no password yet; first sign-in needs the Stage 4 sign-in/reset page)
- [x] Sign-in settings: sign-up off, email/password on, leaked-password check on
- [x] Server endpoints: /api/public/contact-form-submit, /api/admin-invite-user, /api/csv-export-leads, /api/public/audit-log-writer
- [x] Simple contact submission limit (5 per visitor, 3 per email, per hour), approved by the user
- [x] Per-role access tests from the acceptance criteria (run against the live rules with a temporary test account)
- [ ] Turnstile secret (TURNSTILE_SECRET_KEY) — waits on the user; until then contact submit answers 503 and stores nothing
- [ ] Owner notification email to project owners on new inquiry — waits on the user setting up a sender email domain
- [ ] Not exercised: a real invitation email, a full accepted contact submission (needs Turnstile keys), the 403/409/429 paths of contact submit
- [ ] Stage 4 (not supplied): wire the public pages, contact form and admin screens to this backend
