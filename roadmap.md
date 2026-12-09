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
Spec: uploaded "Stage 3 — Supabase Schema / Auth / RLS". Edge Functions in the spec are built as server routes/functions (this stack has no Deno edge functions).
- [x] Lovable Cloud enabled
- [ ] Migration: enums, 13 tables, helpers, triggers, RLS, revokes, 3 buckets, 6 RPCs, seed from Stage 2 fixtures — waits on the user's answer about where roles are stored
- [ ] First super admin account — waits on the user's email
- [ ] Server endpoints: contact submit, invite user, leads CSV export, audit writer — contact submit also needs Turnstile keys and a notification address
- [ ] Sign-in settings: sign-up off, email/password + invite/reset links
- [ ] Per-role access tests from the acceptance criteria
