// Locked audit vocabulary from the Stage 3 blueprint. Add nothing here without a blueprint change.
// Blueprint amendment (Wave 3 Phase 3.5, sec F1 / eng C2 option (a), 2026-12-15): "content.create"
// added as the 17th action because migration 00000000000001's audit trigger emits it for content
// INSERTs and the DB CHECK permits it; the app vocabulary now matches, closing the silent drift.
export const AUDIT_ACTIONS = [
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
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];
