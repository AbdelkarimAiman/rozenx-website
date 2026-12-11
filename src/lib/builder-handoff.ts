export const VALID_PROJECT_TYPES = [
  "website",
  "dashboard",
  "mvp",
  "crm",
  "automation",
  "brand",
  "web-product-engineering",
  "business-process-automation",
  "digital-operations-growth",
] as const;

export const SOLUTION_PROJECT_TYPE_MAP: Record<string, string> = {
  "bilingual-marketing-cms": "website",
  "sme-ops-dashboard": "dashboard",
  "startup-mvp-blueprint": "mvp",
  "lead-crm-hub": "crm",
  "automation-workflow-pack": "automation",
  "personal-brand-studio": "brand",
};

/**
 * Resolves a solution slug (or explicit DB project_type) to a valid #contact project_type option.
 */
export function resolveSolutionProjectType(slug: string, explicit?: string | null): string {
  const trimmed = explicit?.trim();
  if (trimmed && (VALID_PROJECT_TYPES as readonly string[]).includes(trimmed)) {
    return trimmed;
  }
  return SOLUTION_PROJECT_TYPE_MAP[slug] ?? "website";
}

const SUMMARY_BLOCK_RE =
  /(?:^|\n{1,2})(?:Concept: [^\n]+\nEnabled modules: [^\n]+\nNote: [^\n]+|التصور: [^\n]+\nالوحدات المفعلة: [^\n]+\nملاحظة: [^\n]+)/g;

/**
 * Inserts or replaces the Solution Builder summary block inside #contact's message field
 * while preserving any manual text typed by the visitor.
 */
export function mergeBuilderSummary(prevMessage: string, nextSummary: string): string {
  const cleanNext = nextSummary.trim();
  if (!cleanNext) return prevMessage;

  const stripped = prevMessage.replace(SUMMARY_BLOCK_RE, "").trim();
  const combined = stripped ? `${stripped}\n\n${cleanNext}` : cleanNext;
  return combined.slice(0, 5000);
}
