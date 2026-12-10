import { describe, expect, it } from "vitest";
import {
  inquirySubmissionSchema,
  uploadRequestSchema,
  ATTACHMENT_MAX_BYTES,
} from "./inquiry-schema";
import { LEAD_CSV_COLUMNS, csvCell, leadsCsvFilename } from "./leads-csv";
import { AUDIT_ACTIONS } from "./audit-actions";
import { SUBMISSION_WINDOW_MS, rateLimitHeaders } from "./submission-limit";

const valid = {
  full_name: "Ada Lovelace",
  email: "ada@example.com",
  message: "Hello",
  turnstile_token: "token",
};
const ok = (input: unknown) => inquirySubmissionSchema.safeParse(input).success;

describe("inquiry submission rules", () => {
  it("requires a name of 2 to 200 characters", () => {
    expect(ok({ ...valid, full_name: "A" })).toBe(false);
    expect(ok({ ...valid, full_name: "Al" })).toBe(true);
    expect(ok({ ...valid, full_name: "x".repeat(200) })).toBe(true);
    expect(ok({ ...valid, full_name: "x".repeat(201) })).toBe(false);
  });
  it("requires a message of 1 to 5000 characters", () => {
    expect(ok({ ...valid, message: "" })).toBe(false);
    expect(ok({ ...valid, message: "x".repeat(5000) })).toBe(true);
    expect(ok({ ...valid, message: "x".repeat(5001) })).toBe(false);
  });
  it("requires a verification token", () => {
    const { turnstile_token: _omitted, ...withoutToken } = valid;
    expect(ok(withoutToken)).toBe(false);
  });
  it("only accepts attachments that sit in the pending folder", () => {
    expect(
      ok({ ...valid, attachment_key: "pending/123e4567-e89b-12d3-a456-426614174000/brief.pdf" }),
    ).toBe(true);
    expect(ok({ ...valid, attachment_key: "123e4567-e89b-12d3-a456-426614174000/brief.pdf" })).toBe(
      false,
    );
    expect(ok({ ...valid, attachment_key: "pending/../secret.pdf" })).toBe(false);
  });
});

describe("attachment upload rules", () => {
  const request = {
    action: "request-upload-url",
    filename: "brief.pdf",
    content_type: "application/pdf",
    size: 1024,
  };
  it("caps attachments at 10 MB", () => {
    expect(ATTACHMENT_MAX_BYTES).toBe(10485760);
    expect(uploadRequestSchema.safeParse({ ...request, size: 10485760 }).success).toBe(true);
    expect(uploadRequestSchema.safeParse({ ...request, size: 10485761 }).success).toBe(false);
  });
  it("refuses file types outside the allowed list", () => {
    expect(uploadRequestSchema.safeParse({ ...request, content_type: "text/html" }).success).toBe(
      false,
    );
  });
});

describe("lead export rules", () => {
  it("exports 16 columns and no hashes", () => {
    expect(LEAD_CSV_COLUMNS).toHaveLength(16);
    expect(LEAD_CSV_COLUMNS).not.toContain("ip_hash");
    expect(LEAD_CSV_COLUMNS).not.toContain("turnstile_token_hash");
  });
  it("names the file rozenx-leads-<YYYYMMDD>.csv", () => {
    expect(leadsCsvFilename(new Date("2026-12-09T10:00:00Z"))).toBe("rozenx-leads-20261209.csv");
  });
  it("quotes commas and quotes, and defuses spreadsheet formulas", () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(csvCell(null)).toBe("");
  });
});

describe("audit vocabulary", () => {
  it("holds the 16 locked actions", () => {
    expect(AUDIT_ACTIONS).toHaveLength(16);
    expect(new Set(AUDIT_ACTIONS).size).toBe(16);
  });
});

describe("submission limit", () => {
  it("counts over one hour and tells the caller when to retry", () => {
    expect(SUBMISSION_WINDOW_MS).toBe(3600000);
    const now = Date.parse("2026-12-09T10:00:00Z");
    const headers = rateLimitHeaders(5, now + 90_000, now);
    expect(headers["Retry-After"]).toBe("90");
    expect(headers["X-RateLimit-Limit"]).toBe("5");
    expect(headers["X-RateLimit-Remaining"]).toBe("0");
    expect(headers["X-RateLimit-Reset"]).toBe(String((now + 90_000) / 1000));
  });
});
