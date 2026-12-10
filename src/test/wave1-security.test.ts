import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const read = (rel: string) => readFileSync(path.join(ROOT, rel), "utf8");

describe("Wave 1 security/static checks", () => {
  it("migrations dir exists with >=1 sql and combined content", () => {
    const dir = path.join(ROOT, "supabase/migrations");
    expect(existsSync(dir) && statSync(dir).isDirectory()).toBe(true);
    const sqls = readdirSync(dir).filter((f) => f.endsWith(".sql"));
    expect(sqls.length).toBeGreaterThanOrEqual(1);
    const combined = sqls.map((f) => readFileSync(path.join(dir, f), "utf8")).join("\n");
    const tables = [
      "analytics_events",
      "audit_logs",
      "faqs",
      "inquiries",
      "nav_links",
      "portfolio_items",
      "process_steps",
      "profiles",
      "rate_limit_buckets",
      "sections_visibility",
      "seo_metadata",
      "services",
      "site_settings",
      "solutions",
    ];
    for (const t of tables) expect(combined).toContain(t);
    expect(combined).toContain("rate_limit_buckets");
    expect(combined).toMatch(/sections_visibility[\s\S]*?using \(true\)/i);
    expect(combined).toContain("('media','media',true,10485760");
    expect(combined).toContain("('avatars','avatars',true,2097152");
    expect(combined).toContain("('attachments','attachments',false,10485760");
    expect(combined).toContain("by_project_type");
    expect(combined).toContain("by_solution_interest");
    expect(combined).toContain("analytics_by_locale");
    expect(combined).toContain("analytics_by_theme");
    expect(combined).toContain("unique_sessions_30d");
    expect(combined).toContain("42501");
    expect(combined).toContain("guard_profile_privilege");
    expect(combined).toContain("audit_cms_write");
    expect(combined).toContain("increment_rate_limit");
    expect(combined).toContain('tagline_en":"We bring your digital dreams to reality."');
    expect(combined).toContain("نحن نجعل أحلامك الرقمية حقيقة.");
    expect(combined).toContain("service:");
    expect(combined).toContain("solution:");
  });

  it("tooling hygiene", () => {
    const prettier = read(".prettierrc");
    expect(prettier).toContain('"endOfLine": "auto"');
    const nvmrc = read(".nvmrc");
    expect(nvmrc).toContain("20");
    const pkg = read("package.json");
    expect(pkg).toContain('"node": ">=20 <21"');
    const env = read(".env.example");
    const locked = [
      "VITE_SUPABASE_URL",
      "VITE_SUPABASE_ANON_KEY",
      "VITE_TURNSTILE_SITE_KEY",
      "SUPABASE_SERVICE_ROLE_KEY",
      "TURNSTILE_SECRET_KEY",
      "NOTIFY_TO_EMAIL",
      "IP_HASH_SALT",
      "IP_HASH_SALT_NEXT",
      "ALLOWED_ORIGINS",
    ];
    for (const name of locked) expect(env).toContain(`${name}=`);
    const roadmap = read("roadmap.md");
    expect(roadmap).not.toMatch(/abcmoon/i);
    const client = read("src/integrations/supabase/client.ts");
    expect(client).toContain("VITE_SUPABASE_ANON_KEY");
    const http = read("src/lib/api/http.server.ts");
    expect(http).toContain("IP_HASH_SALT");
    const idx = http.indexOf("ipHash");
    if (idx >= 0) {
      const region = http.slice(idx, idx + 600);
      expect(region).not.toContain("SERVICE_ROLE_KEY");
    }
  });

  it("contact form hardening", () => {
    const cf = read("src/lib/api/contact-form-submit.server.ts");
    expect(cf).toContain("rl:ip");
    expect(cf).toContain("rl:email");
    expect(cf).toMatch(/increment_rate_limit/);
    expect(cf).toMatch(/AbortSignal\.timeout\(5000\)|timeout\(5000\)/);
    expect(cf).toContain("rate_limited");
    expect(cf).toContain("turnstile_failed");
    expect(cf).toContain("duplicate_token");
    expect(cf).toContain("validation_failed");
    expect(cf).toMatch(/honeypot/i);
    expect(cf).toMatch(/202/);
    expect(cf).toMatch(/inquiry_id/);
    expect(cf).toContain("NOTIFY_TO_EMAIL");
    const fn = read("supabase/functions/contact-form-submit/index.ts");
    expect(fn).toContain("Deno.serve");
    expect(fn).not.toContain("501");
  });

  it("CORS not wildcard", () => {
    const http = read("src/lib/api/http.server.ts");
    expect(http).toContain("ALLOWED_ORIGINS");
    expect(http).not.toMatch(/Access-Control-Allow-Origin["']?\s*[:=]\s*["']\*/);
  });
});
