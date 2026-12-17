# F3 — Security Headers & CSP Design Spike

**Project:** RoZenX Official Website (`rozenx-website`)  
**Stack:** TanStack Start + Nitro, Vite 8.1.7, Cloudflare Workers via wrangler (nitro `cloudflare` preset)  
**Server entry:** `src/server.ts` (Nitro server entry override via `vite.config.ts` `tanstackStart.server.entry = "server"`)  
**Task:** ENG-S18-04 (F3 — Security headers & CSP design) | Owner: eng-backend-developer | Priority: P1  
**Type:** Spike / design document only — zero application code ("Files Changed: none")  
**Gate:** PENDING Gate 3. Sec R1 (M13 launch condition R1 — pre-launch blocker, not waived). Do NOT mark DONE without explicit Gate 3 APPROVED.  
**Related:** ENG-S18-05 (implementation: header injection in `src/server.ts`), ENG-S18-06 (regression gate)

---

## 1. Exact header set

The following five headers are injected on **every** response the worker emits — SSR HTML, `/api/*` JSON routes, static assets, and 500 error pages (see §2 delivery vehicle):

```
Content-Security-Policy: default-src 'self'; script-src 'self' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.supabase.co https://*.lovable.cloud; font-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.lovable.cloud wss://*.lovable.cloud https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=(), ambient-light-sensor=(), autoplay=(), encrypted-media=()
```

Design notes on the set:
- `default-src 'self'` is the baseline; every listed directive narrows or extends it.
- No `unsafe-eval` anywhere (WebGL2 inline GLSL is not JS evaluation — see §3).
- No `script-src 'unsafe-inline'` (theme initialization is external, same-origin — see §3).
- No CSP `report-uri`/`report-to` and no `upgrade-insecure-requests` in this spike (monitoring-only follow-on).
- `Strict-Transport-Security` (HSTS) deliberately excluded pending HTTPS confirmation on the Workers deployment (§6).
- `frame-ancestors 'none'` is stronger than `X-Frame-Options: DENY` for modern browsers; both are kept for defense in depth (older clients honor `X-Frame-Options`).

---

## 2. Delivery vehicle: `src/server.ts:50-63` (single fetch choke point)

`src/server.ts` is the worker entry point. It imports `@tanstack/react-start/server-entry`, invokes `handler.fetch(request, env, ctx)`, normalizes h3-swallowed SSR 500s into a rendered error page, and returns the response. **Every** response the worker emits passes through this one `fetch` wrapper:

1. SSR page HTML (including `/`, `/admin/*`, `/privacy`, `/terms`, service/solution detail pages).
2. `/api/*` JSON routes (`admin-invite-user`, `csv-export-leads`, `public/audit-log-writer`, …).
3. Static assets served from `.output/public/` (Nitro static handling under the Workers target).
4. 500 error pages — both the `normalizeCatastrophicSsrResponse` path and the top-level `catch` block.

**Header injection belongs here** (ENG-S18-05): build a `securityHeaders` `Headers` init and merge it into `response.headers` on all three return paths, without overwriting headers Nitro already set (e.g. `content-type`). Injecting once at the choke point gives exactly-once, every-response coverage with no per-route code and no risk of missing a new route.

### Why not `.output/public/_headers`

1. `_headers` is a Cloudflare **Pages** feature; **Cloudflare Workers ignore it**. This project deploys to Workers via wrangler (`preview: npx wrangler --cwd ./ dev`; build emits `.output/server/wrangler.json`), not Pages.
2. `.output/public/` is gitignored build output, regenerated on every `npm run build`. A header file living only in build output is not source-controlled and would be lost on rebuild/redeploy.

### Why not `vercel.json`

- The target platform is Cloudflare Workers, not Vercel. No `vercel.json` exists or is planned for this target; the legacy GAP_REPORT Stage 5 `vercel.json` proposal is superseded by the Cloudflare target (TASKS_MASTER.md Session 18 scope constraint: all application code in `rozenx-website`, Cloudflare/Wrangler).

---

## 3. CSP rationale per finding

| Directive | Finding / rationale |
|---|---|
| `default-src 'self'` | Baseline: anything not explicitly listed is restricted to same-origin. |
| `script-src 'self' https://challenges.cloudflare.com` | All application code, lazy chunks, and `/assets/*` are same-origin JS. `https://challenges.cloudflare.com` is the Turnstile script source. No `unsafe-inline`: theme initialization is external (`public/theme-init.js`, same-origin) and there are no inline `<script>` blocks. framer-motion uses inline **style attributes**, not inline scripts, so it does not weaken script-src. |
| `style-src 'self' 'unsafe-inline'` | `'unsafe-inline'` required because framer-motion emits inline `style` attributes on animated elements; `'self'` covers same-origin stylesheets. |
| `img-src 'self' data: blob: https://*.supabase.co https://*.lovable.cloud` | `'self'` for self-hosted `@fontsource` images/icons under `/assets`; `data:` for inline data URIs; `blob:` for client-generated blob URLs; `*.supabase.co` for CMS cover images/gallery assets in Supabase Storage; `*.lovable.cloud` for Lovable CMS images. |
| `font-src 'self' data:` | Fonts are self-hosted via `@fontsource` (Inter variable, IBM Plex Sans Arabic, JetBrains Mono) served from `/assets`; `data:` covers data-URI fonts if any. No Google Fonts or other cross-origin font provider. |
| `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.lovable.cloud wss://*.lovable.cloud https://challenges.cloudflare.com` | Same-origin API/SSR; Supabase REST/Realtime over `https` + `wss` to `*.supabase.co` (API, Auth, Realtime, Storage); Lovable CMS endpoints over https/wss; Turnstile siteverify at `https://challenges.cloudflare.com`. |
| `frame-src https://challenges.cloudflare.com` | Turnstile widget iframe loads from challenges.cloudflare.com. |
| `frame-ancestors 'none'` | Page must not be embeddable in any iframe (clickjacking defense). |
| `base-uri 'self'` | Prevents `<base>` hijacking of relative URLs. |
| `object-src 'none'` | Blocks `<object>`, `<embed>`, `<applet>` plugin execution. |
| `form-action 'self'` | Prevents form submission to external endpoints (form hijacking). |
| No `unsafe-eval` | WebGL2 shaders are inline GLSL strings passed to the WebGL API — not JavaScript evaluation. No `eval`/`new Function`/dynamic script injection exists in the bundle, so WebGL2 is unaffected by CSP. |

---

## 4. Breakage analysis

| Area | Verdict | Basis |
|---|---|---|
| `/` → HTTP 200 | No breakage | SSR HTML is same-origin; subresources (same-origin JS/CSS, `theme-init.js`, self-hosted fonts) are covered by `'self'`; inline styles allowed. |
| Fonts (woff2 / woff) | Allowed | `@fontsource` fonts served from `/assets` (same-origin) → `font-src 'self'` + `data:`. |
| Turnstile | Allowed | script + frame + connect to `https://challenges.cloudflare.com` explicitly listed. |
| Supabase (API / Auth / Storage / Realtime) | Allowed | `*.supabase.co` https + wss in `connect-src`; `*.supabase.co` in `img-src` for storage images. |
| Lovable CMS images | Allowed | `*.lovable.cloud` in `img-src` + `connect-src`. |
| WebGL2 hero canvas | Unaffected | Inline GLSL shaders are not JavaScript; no `unsafe-eval` required; shaders load via the WebGL API, outside CSP script policy. |
| Lazy chunks / assets | Allowed | Same-origin JS modules under `/assets/*` → `script-src 'self'`; CSS → `style-src 'self'`. |
| Admin routes (`/admin/*`) | Functional | Same-origin SSR HTML; no cross-origin subresources beyond those already allowed; `frame-ancestors 'none'` does not affect same-origin navigation. |
| 500 error paths | Headers applied | Delivery vehicle (§2) covers the normalized-500 path and the catch block, so error responses receive the same five headers. |

Risk notes:
- `frame-ancestors 'none'` is stricter than `X-Frame-Options: DENY`; both are set for defense in depth.
- Any future feature needing cross-origin iframes, inline scripts, or `eval` must amend CSP before launch — no ad-hoc relaxation.
- `object-src 'none'` blocks legacy plugin embeds; none are used in the application.

---

## 5. Alignment to Sec R1

This design implements the live CSP + security headers required by **Sec R1** (M13 launch condition R1 — pre-launch blocker, not waived, per TASKS_MASTER.md §M13 CEO Waivers & Launch Conditions). R1 remains open: M13 approval must not be cited as CSP-complete. The header set in §1 is the locked target for ENG-S18-05 implementation and for the Sec R1 browser console matrix verification (`/`, `/admin/*`, contact submit with Turnstile — zero CSP violations).

---

## 6. Out of scope / deliberately excluded for this spike

- **HSTS (`Strict-Transport-Security`):** omitted pending HTTPS confirmation on the Workers deployment (custom domain vs `*.workers.dev`); candidate follow-on.
- **CSP reporting** (`report-uri`/`report-to`) and `upgrade-insecure-requests`: monitoring-only, follow-on.
- **`vercel.json` / `_headers`:** not delivery vehicles for this Cloudflare Workers target (§2).
- **Implementation in `src/server.ts`:** belongs to ENG-S18-05. This spike produces no code changes ("Files Changed: none").

---

## 7. Verification path (ENG-S18-05 / QA)

- `curl -I http://localhost:4173/` and `curl -I` on an asset → all five headers present, HTTP 200.
- `npm run build` clean; headers emitted/preserved in build output.
- Zero console CSP violations on `/`, `/admin/*`, and contact submit (Turnstile).
- `/` 200; woff2/woff fonts load; Turnstile + Supabase domains reachable; WebGL2 hero canvas unaffected; admin routes functional.

Sign-off: this design doc → eng-lead + sec-lead + rebel Gate 3 review → `APPROVED` → ENG-S18-05 implementation → ENG-S18-06 regression gate → CEO Phase 4 sign-off → ENG-S18-04 marked `DONE`.
