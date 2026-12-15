// The 16 exported lead columns. Hashes and the private attachment path are never exported.
export const LEAD_CSV_COLUMNS = [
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
export const LEAD_CSV_MAX_ROWS = 10_000;
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  // Spreadsheets run cells that start with these characters as formulas.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
export function csvRow(row: Record<string, unknown>): string {
  const normalized: Record<string, unknown> = { ...row };
  if (normalized["has_attachment"] === undefined) {
    normalized["has_attachment"] = row["attachment_url"] != null;
  }
  return LEAD_CSV_COLUMNS.map((column) => csvCell(normalized[column])).join(",") + "\r\n";
}
export function leadsCsvFilename(date: Date): string {
  return `rozenx-leads-${date.toISOString().slice(0, 10).replace(/-/g, "")}.csv`;
}
