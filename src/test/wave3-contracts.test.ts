// QA-W3-04 static contracts (filesystem evidence only):
// route surface, RPC-only writes for locked tables, no-signup, no skipped
// tests, locked audit vocabulary. Static presence NEVER proves live RLS/RPC
// enforcement — those cells stay NOT CLAIMED in the QA report.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { AUDIT_ACTIONS } from "@/lib/audit-actions";

const root = process.cwd();
const read = (rel: string) => readFileSync(resolve(root, rel), "utf8");

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx)$/.test(entry)) out.push(full);
  }
  return out;
}

const ADMIN_ROUTE_FILES = [
  "src/routes/admin.tsx",
  "src/routes/admin.lazy.tsx",
  "src/routes/admin.login.tsx",
  "src/routes/admin.login.lazy.tsx",
  "src/routes/admin.index.tsx",
  "src/routes/admin.index.lazy.tsx",
  "src/routes/admin.leads.tsx",
  "src/routes/admin.leads.lazy.tsx",
  "src/routes/admin.leads.$id.tsx",
  "src/routes/admin.leads.$id.lazy.tsx",
  "src/routes/admin.analytics.tsx",
  "src/routes/admin.users.tsx",
  "src/routes/admin.audit.tsx",
  "src/routes/admin.settings.tsx",
  "src/routes/admin.profile.tsx",
  "src/routes/admin.content.hero.tsx",
  "src/routes/admin.content.services.tsx",
  "src/routes/admin.content.solutions.tsx",
  "src/routes/admin.content.process.tsx",
  "src/routes/admin.content.portfolio.tsx",
  "src/routes/admin.content.faq.tsx",
  "src/routes/admin.content.navigation.tsx",
  "src/routes/admin.content.seo.tsx",
  "src/routes/admin.content.sections.tsx",
];

describe("Wave 3 route surface (static)", () => {
  it("all A2 admin route files exist", () => {
    for (const f of ADMIN_ROUTE_FILES) {
      expect(existsSync(resolve(root, f)), f).toBe(true);
    }
  });

  it("no PageShell stub remains on any /admin/* route and the splat is gone", () => {
    expect(existsSync(resolve(root, "src/routes/admin.$.tsx"))).toBe(false);
    for (const f of ADMIN_ROUTE_FILES) {
      const src = read(f);
      expect(src, f).not.toContain("PageShell");
      expect(src, f).not.toContain("adminPending");
    }
  });

  it("login is a thin route with a lazy sibling (admin code stays out of entry)", () => {
    const thin = read("src/routes/admin.login.tsx");
    expect(thin).toContain("createFileRoute");
    expect(thin).not.toContain("login-card");
    expect(read("src/routes/admin.login.lazy.tsx")).toContain("createLazyFileRoute");
    expect(read("src/routes/admin.login.lazy.tsx")).toContain("LoginCard");
  });
});

describe("RPC-only writes for locked tables (static)", () => {
  const clientDirs = ["src/components/admin", "src/lib/admin", "src/queries", "src/services/admin"];
  const combined = clientDirs
    .flatMap((d) => walk(resolve(root, d)))
    .map((f) => readFileSync(f, "utf8"))
    .join("\n");

  it("no direct client UPDATE on inquiries (status path is update_lead_status RPC)", () => {
    expect(combined).not.toMatch(/\.from\(["']inquiries["']\)[\s\S]{0,200}?\.update\(/);
  });

  it("no direct client UPDATE on sections_visibility (toggle RPC only)", () => {
    expect(combined).not.toMatch(/\.from\(["']sections_visibility["']\)[\s\S]{0,200}?\.update\(/);
  });

  it("no direct client UPDATE on site_settings (update_site_settings RPC only)", () => {
    expect(combined).not.toMatch(/\.from\(["']site_settings["']\)[\s\S]{0,200}?\.update\(/);
  });

  it("no client INSERT into audit_logs (audit rows are written by RPC/trigger/server)", () => {
    expect(combined).not.toMatch(/\.from\(["']audit_logs["']\)[\s\S]{0,200}?\.insert\(/);
  });

  it("locked RPC names are called at their expected seams", () => {
    expect(read("src/lib/admin/leads.ts")).toContain('rpc("update_lead_status"');
    expect(read("src/components/admin/screens/content/sections-screen.tsx")).toContain(
      'rpc("toggle_section_visibility"',
    );
    expect(read("src/services/admin/settings.service.ts")).toContain('rpc("update_site_settings"');
    expect(read("src/services/admin/settings.service.ts")).toContain('rpc("get_site_settings"');
    expect(read("src/queries/admin/use-dashboard-metrics.ts")).toContain(
      'rpc("get_dashboard_metrics"',
    );
    expect(read("src/components/admin/screens/leads-screen.tsx")).toContain(
      "/api/csv-export-leads",
    );
    expect(read("src/lib/admin/users.ts")).toContain("/api/admin-invite-user");
  });

  it("updateLeadStatus sends p_inquiry_id/p_status and notes only when non-null", () => {
    const src = read("src/lib/admin/leads.ts");
    expect(src).toContain("p_inquiry_id");
    expect(src).toContain("p_status");
    expect(src).toContain("p_internal_notes");
    expect(src).toMatch(/if \(internalNotes !== null\)/);
  });
});

describe("no public sign-up surface (static)", () => {
  it("no signup/register route file exists", () => {
    const routes = readdirSync(resolve(root, "src/routes"));
    expect(routes.some((r) => /sign-?up|register/i.test(r))).toBe(false);
  });

  it("no Sign up copy in admin components or routes", () => {
    const files = [
      ...walk(resolve(root, "src/components/admin")),
      ...readdirSync(resolve(root, "src/routes"))
        .filter((r) => r.startsWith("admin"))
        .map((r) => resolve(root, "src/routes", r)),
    ];
    for (const f of files) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/sign up|signup/i);
    }
  });
});

describe("suite hygiene (static)", () => {
  it("no skipped or focused tests anywhere in src tests", () => {
    const files = [
      ...walk(resolve(root, "src/test")),
      ...walk(resolve(root, "src/lib")).filter((f) => /\.test\.(ts|tsx)$/.test(f)),
    ];
    expect(files.length).toBeGreaterThan(10);
    for (const f of files) {
      const src = readFileSync(f, "utf8");
      expect(src, f).not.toMatch(/\.(skip|only)\(|it\.todo\(|test\.todo\(|describe\.todo\(/);
      expect(src, f).not.toMatch(/\bxit\(|\bxdescribe\(/);
    }
  });
});

describe("locked audit vocabulary (static)", () => {
  it("AUDIT_ACTIONS is exactly the 17-action locked vocabulary (incl. content.create)", () => {
    // Wave 3 Phase 3.5 blueprint amendment (sec F1 / eng C2 option (a)): content.create
    // is the 17th locked action, matching the INSERT branch emitted by migration
    // 00000000000001's audit trigger.
    expect([...AUDIT_ACTIONS].sort()).toEqual(
      [
        "content.update",
        "content.publish",
        "content.delete",
        "content.create",
        "section.toggle",
        "lead.status",
        "lead.note",
        "lead.export",
        "user.invite",
        "user.suspend",
        "user.reactivate",
        "user.role_change",
        "settings.update",
        "media.upload",
        "media.delete",
        "system.maintenance_toggle",
        "audit.retention_purge",
      ].sort(),
    );
  });

  it("migration-emitted content.create is a member of AUDIT_ACTIONS (no silent drift)", () => {
    const migration = read("supabase/migrations/00000000000001_wave3_admin_gaps.sql");
    expect(migration).toContain("content.create");
    expect(AUDIT_ACTIONS).toContain("content.create");
  });

  it("audit-log-writer zod enum derives from AUDIT_ACTIONS (no hardcoded vocabulary)", () => {
    expect(read("src/lib/api/audit-log-writer.server.ts")).toContain("z.enum(AUDIT_ACTIONS)");
  });
});

describe("Phase 3.5 backend remediation contracts (static)", () => {
  it("invite duplicate uses ONE generic message (no active/suspended state leak)", () => {
    const src = read("src/lib/api/admin-invite-user.server.ts");
    expect(src).toContain("An account with this email already exists");
    expect(src).not.toContain("belongs to an active staff member");
    expect(src).not.toContain("belongs to a suspended staff member");
  });

  it("invite audit is fail-closed: failure rolls back and returns 500, never a bare 201", () => {
    const src = read("src/lib/api/admin-invite-user.server.ts");
    expect(src).toContain("audit-rollback");
    expect(src).toContain("Could not record the invitation audit entry");
    // The old fail-open pattern (log-and-201) must not return.
    expect(src).not.toMatch(/if \(audit\.error\) console\.error/);
  });

  it("brand-asset upload rejects non-allowlisted MIME types before upload (no SVG)", () => {
    const src = read("src/services/admin/settings.service.ts");
    expect(src).toContain("BRAND_ASSET_MIME_TYPES");
    expect(src).toContain("isAllowedBrandAssetMime(file.type)");
    expect(src).not.toContain('"image/svg+xml"');
  });

  it("security-closure migration exists with the F0 revoke and SVG removal", () => {
    const migration = read("supabase/migrations/00000000000002_wave3_security_closure.sql");
    expect(migration).toContain(
      "submit_inquiry(text, text, text, text, text, text, text, text, text, text, text, text, text, text)",
    );
    expect(migration).toContain("image/svg+xml");
    expect(migration).toContain("enable row level security");
    expect(migration).toContain("seo_metadata_canonical_url_safe");
  });
});
