import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {},
}));

import {
  buildNotifyEmailContent,
  escapeHtml,
  parseNotifyRecipients,
} from "@/lib/api/contact-form-submit.server";

describe("notify email helpers", () => {
  it("parses single and comma-separated recipients cleanly with deduplication", () => {
    expect(parseNotifyRecipients(undefined)).toEqual([]);
    expect(parseNotifyRecipients("")).toEqual([]);
    expect(parseNotifyRecipients("owner@rozenx.net")).toEqual(["owner@rozenx.net"]);
    expect(
      parseNotifyRecipients(
        "  owner@rozenx.net , team@gmail.com, invalid-email, , OWNER@rozenx.net , ops@rozenx.net ",
      ),
    ).toEqual(["owner@rozenx.net", "team@gmail.com", "ops@rozenx.net"]);
  });

  it("escapes HTML special characters against injection", () => {
    expect(escapeHtml(`<script>alert("x")</script> & 'y'`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;",
    );
  });

  it("builds full-detail HTML and plain-text notification content safely", () => {
    const content = buildNotifyEmailContent(
      "inq-123",
      {
        full_name: `Sara <Admin>`,
        email: "sara@example.com",
        company: "Acme & Co",
        phone: "+970599000000",
        project_type: "crm",
        solution_interest: "lead-crm-hub",
        budget_range: "$5k-$10k",
        timeline: "6 weeks",
        referral_source: "LinkedIn",
        source_locale: "ar",
        message: "Line 1\n<img src=x onerror=alert(1)>",
        turnstile_token: "tok",
      },
      "brief.pdf",
    );

    expect(content.subject).toContain("Sara <Admin>");
    expect(content.subject).toContain("(crm)");

    // Plain text contains every field + direct admin URL
    expect(content.text).toContain("Full Name: Sara <Admin>");
    expect(content.text).toContain("Email: sara@example.com");
    expect(content.text).toContain("Company: Acme & Co");
    expect(content.text).toContain("Project Type: crm");
    expect(content.text).toContain("Solution Interest: lead-crm-hub");
    expect(content.text).toContain("Budget: $5k-$10k");
    expect(content.text).toContain("Timeline: 6 weeks");
    expect(content.text).toContain("Locale: AR");
    expect(content.text).toContain("Attachment: Yes — brief.pdf");
    expect(content.text).toContain("https://rozenx.net/admin/leads");

    // HTML escapes untrusted input and preserves line breaks
    expect(content.html).toContain("Sara &lt;Admin&gt;");
    expect(content.html).toContain("Acme &amp; Co");
    expect(content.html).toContain("Line 1<br />&lt;img src=x onerror=alert(1)&gt;");
    expect(content.html).not.toContain("<img src=x");
    expect(content.html).toContain('href="https://rozenx.net/admin/leads"');
  });
});
