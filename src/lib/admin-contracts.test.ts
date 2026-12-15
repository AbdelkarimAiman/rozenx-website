// QA-W3-04 pure contracts (mock-free, no DOM): CSV export shape, filename,
// formula-injection escaping, legal lead transitions, href safety mirror.
// Evidence kind: pure-function unit. Live RLS/RPC/audit enforcement NOT CLAIMED.
import { describe, expect, it } from "vitest";
import {
  LEAD_CSV_COLUMNS,
  LEAD_CSV_MAX_ROWS,
  csvCell,
  csvRow,
  leadsCsvFilename,
} from "@/lib/leads-csv";
import { LEGAL_TRANSITIONS, legalNext } from "@/lib/admin/leads";
import { isSafeHref } from "@/lib/admin/url-validation";

const LOCKED_COLUMNS = [
  "id",
  "created_at",
  "updated_at",
  "full_name",
  "email",
  "phone",
  "company",
  "project_type",
  "solution_interest",
  "budget_range",
  "timeline",
  "message",
  "status",
  "source_locale",
  "referral_source",
  "has_attachment",
] as const;

describe("CSV column contract (locked 16, exact order)", () => {
  it("exports the 16 locked columns in exact order", () => {
    expect(LEAD_CSV_COLUMNS).toEqual([...LOCKED_COLUMNS]);
  });

  it("header row joins to the locked order with no drift", () => {
    expect(LOCKED_COLUMNS.join(",")).toBe(LEAD_CSV_COLUMNS.join(","));
    expect(LEAD_CSV_COLUMNS).toHaveLength(16);
  });

  it("never exports hash/internal columns", () => {
    for (const banned of ["turnstile_token_hash", "ip_hash", "internal_notes", "attachment_url"]) {
      expect(LEAD_CSV_COLUMNS).not.toContain(banned);
    }
  });

  it("caps export rows at 10,000", () => {
    expect(LEAD_CSV_MAX_ROWS).toBe(10_000);
  });
});

describe("csvRow derivation and exclusions", () => {
  const base = {
    id: "i-1",
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-02T00:00:00Z",
    full_name: "Ada Lovelace",
    email: "ada@example.com",
    phone: "+15551234567",
    company: "Acme",
    project_type: "web",
    solution_interest: "audit",
    budget_range: "10k",
    timeline: "q1",
    message: "hello",
    status: "new",
    source_locale: "en",
    referral_source: "search",
  };

  it("derives has_attachment=true when attachment_url is present", () => {
    const cells = csvRow({ ...base, attachment_url: "private/path.pdf" })
      .trimEnd()
      .split(",");
    expect(cells[15]).toBe("true");
    expect(cells).toHaveLength(16);
  });

  it("derives has_attachment=false when attachment_url is null", () => {
    const cells = csvRow({ ...base, attachment_url: null })
      .trimEnd()
      .split(",");
    expect(cells[15]).toBe("false");
  });

  it("respects an explicit has_attachment value", () => {
    const cells = csvRow({ ...base, has_attachment: true, attachment_url: null })
      .trimEnd()
      .split(",");
    expect(cells[15]).toBe("true");
  });

  it("emits CRLF line endings and exactly 16 cells", () => {
    const row = csvRow(base);
    expect(row.endsWith("\r\n")).toBe(true);
    expect(row.trimEnd().split(",")).toHaveLength(16);
  });

  it("never leaks poison fields present on the row object", () => {
    const row = csvRow({
      ...base,
      turnstile_token_hash: "SECRET_HASH",
      ip_hash: "SECRET_IP",
      internal_notes: "SECRET_NOTE",
      attachment_url: "private/secret.pdf",
    });
    expect(row).not.toContain("SECRET_HASH");
    expect(row).not.toContain("SECRET_IP");
    expect(row).not.toContain("SECRET_NOTE");
    expect(row).not.toContain("secret.pdf");
  });

  it("renders missing values as empty cells", () => {
    const cells = csvRow({ id: "i-2" }).trimEnd().split(",");
    expect(cells[0]).toBe("i-2");
    expect(cells[3]).toBe("");
    expect(cells[12]).toBe("");
  });
});

describe("csvCell formula-injection escaping", () => {
  it.each(["=2+5+cmd", "+2+5", "-2+5", "@SUM(A1)", "\tcmd", "\rcmd"])(
    "prefixes leading formula char in %j with a single quote",
    (value) => {
      const out = csvCell(value);
      expect(out.startsWith("'") || out.startsWith("\"'")).toBe(true);
      expect(out).toContain(value.replace(/\r/g, "\\r") === value ? value : value);
    },
  );

  it("does not prefix ordinary text", () => {
    expect(csvCell("Ada Lovelace")).toBe("Ada Lovelace");
    expect(csvCell("a=b")).toBe("a=b");
  });

  it("documents actual behaviour: leading space is not a formula prefix trigger", () => {
    // Current regex pins to position 0; a space-led cell passes through unchanged.
    expect(csvCell(" =cmd")).toBe(" =cmd");
  });

  it("quotes cells containing commas", () => {
    expect(csvCell("a,b")).toBe('"a,b"');
  });

  it("doubles embedded double quotes", () => {
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
  });

  it("quotes cells containing newlines", () => {
    expect(csvCell("line1\nline2")).toBe('"line1\nline2"');
  });

  it("renders null/undefined as empty and numbers as digits", () => {
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
    expect(csvCell(42)).toBe("42");
    expect(csvCell(true)).toBe("true");
  });
});

describe("leadsCsvFilename", () => {
  it("matches rozenx-leads-<YYYYMMDD>.csv", () => {
    expect(leadsCsvFilename(new Date())).toMatch(/^rozenx-leads-\d{8}\.csv$/);
  });

  it("uses the UTC calendar date for a fixed instant", () => {
    expect(leadsCsvFilename(new Date("2026-12-15T12:00:00Z"))).toBe("rozenx-leads-20261215.csv");
    expect(leadsCsvFilename(new Date("2026-01-05T23:59:59Z"))).toBe("rozenx-leads-20260105.csv");
  });
});

describe("legalNext transition table (middleware mirror of baseline:431)", () => {
  it.each([
    ["new", ["in_review", "archived"]],
    ["in_review", ["contacted", "archived"]],
    ["contacted", ["won", "archived"]],
    ["won", ["archived"]],
    ["archived", ["in_review"]],
  ] as const)("legalNext(%s) = %j", (from, expected) => {
    expect(legalNext(from)).toEqual([...expected]);
    expect(LEGAL_TRANSITIONS[from]).toEqual([...expected]);
  });

  it.each(["new", "in_review", "contacted", "won", "archived"])(
    "identity transition from %s is illegal",
    (status) => {
      expect(legalNext(status)).not.toContain(status);
    },
  );

  it("unknown status yields no legal targets", () => {
    expect(legalNext("bogus")).toEqual([]);
    expect(legalNext("")).toEqual([]);
  });

  it("covers exactly the five locked statuses", () => {
    expect(Object.keys(LEGAL_TRANSITIONS).sort()).toEqual(
      ["archived", "contacted", "in_review", "new", "won"].sort(),
    );
  });
});

describe("isSafeHref (GAP-W3-01/02 client mirror)", () => {
  it("allows empty, root-relative, and https hrefs", () => {
    expect(isSafeHref("")).toBe(true);
    expect(isSafeHref("/contact")).toBe(true);
    expect(isSafeHref("/services/web")).toBe(true);
    expect(isSafeHref("https://example.com/x?y=1")).toBe(true);
  });

  it("rejects script/data schemes and protocol-relative URLs", () => {
    expect(isSafeHref("javascript:alert(1)")).toBe(false);
    expect(isSafeHref("data:text/html;base64,x")).toBe(false);
    expect(isSafeHref("vbscript:x")).toBe(false);
    expect(isSafeHref("file:///etc/passwd")).toBe(false);
    expect(isSafeHref("//evil.example")).toBe(false);
  });

  it("rejects plain http, bare relatives, and hostless https", () => {
    expect(isSafeHref("http://example.com")).toBe(false);
    expect(isSafeHref("example.com")).toBe(false);
    expect(isSafeHref("https://")).toBe(false);
  });

  it("rejects whitespace and backslash smuggling", () => {
    expect(isSafeHref("/a b")).toBe(false);
    expect(isSafeHref(" /x")).toBe(false);
    expect(isSafeHref("/a\\b")).toBe(false);
    expect(isSafeHref("java\tscript:1")).toBe(false);
  });
});
