import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusBadge } from "@/components/admin/status-badge";

describe("StatusBadge", () => {
  it("renders a single status dot inline with nowrap styling", () => {
    const { container } = render(<StatusBadge status="new" label="New" />);
    const badge = container.firstElementChild as HTMLElement;
    expect(badge.className).toContain("inline-flex");
    expect(badge.className).toContain("items-center");
    expect(badge.className).toContain("whitespace-nowrap");
    expect(badge.querySelectorAll('[aria-hidden="true"]')).toHaveLength(1);
    expect(screen.getByText("New")).toBeVisible();
  });

  it("renders cleanly for Arabic labels without duplicate glyphs", () => {
    render(<StatusBadge status="in_review" label="قيد المراجعة" />);
    const label = screen.getByText("قيد المراجعة");
    expect(label.textContent).toBe("قيد المراجعة");
  });
});
