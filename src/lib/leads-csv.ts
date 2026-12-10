// The 16 exported lead columns. Hashes and the private attachment path are never exported.
export const LEAD_CSV_COLUMNS = [
  "id",
  "created_at",
  "status",
  "full_name",
  "email",
  "phone",
  "company",
  "project_type",
  "solution_interest",
  "budget_range",
  "timeline",
  "message",
  "source_locale",
  "referral_source",
  "has_attachment",
  "updated_at",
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
  return LEAD_CSV_COLUMNS.map((column) => csvCell(row[column])).join(",") + "\r\n";
}
export function leadsCsvFilename(date: Date): string {
  return `rozenx-leads-${date.toISOString().slice(0, 10).replace(/-/g, "")}.csv`;
}
