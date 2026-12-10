// Locked audit vocabulary from the Stage 3 blueprint. Add nothing here without a blueprint change.
export const AUDIT_ACTIONS = [
  "content.update",
  "content.publish",
  "content.delete",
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
