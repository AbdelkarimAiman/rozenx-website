"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminAuth } from "@/lib/admin/auth";
import { RoleGate } from "../role-gate";
import { FormField } from "../form-field";
import { EmptyState } from "../empty-state";
import { AUDIT_ACTIONS, type AuditAction } from "@/lib/audit-actions";
import { fetchAuditPage } from "@/lib/admin/audit";
import type { AuditRow } from "@/lib/admin/audit";

const ACTION_LABEL_KEYS: Record<string, string> = {
  "content.create": "adminAuditActionContentCreate",
  "content.update": "adminAuditActionContentUpdate",
  "content.publish": "adminAuditActionContentPublish",
  "content.delete": "adminAuditActionContentDelete",
  "section.toggle": "adminAuditActionSectionToggle",
  "lead.status": "adminAuditActionLeadStatus",
  "lead.note": "adminAuditActionLeadNote",
  "lead.export": "adminAuditActionLeadExport",
  "user.invite": "adminAuditActionUserInvite",
  "user.suspend": "adminAuditActionUserSuspend",
  "user.reactivate": "adminAuditActionUserReactivate",
  "user.role_change": "adminAuditActionUserRoleChange",
  "settings.update": "adminAuditActionSettingsUpdate",
  "media.upload": "adminAuditActionMediaUpload",
  "media.delete": "adminAuditActionMediaDelete",
  "system.maintenance_toggle": "adminAuditActionSystemMaintenanceToggle",
  "audit.retention_purge": "adminAuditActionAuditRetentionPurge",
};

function humanizeAction(action: string, t: (key: string) => string): string {
  const key = ACTION_LABEL_KEYS[action];
  if (key) return t(key);
  const rest = action.split(".", 2)[1] ?? action;
  return rest.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatWhen(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function shortId(value: string | null): string {
  if (!value) return "—";
  return value.slice(-6);
}

interface Filters {
  actor: string;
  action: string;
  target: string;
  from: string;
  to: string;
}

const EMPTY_FILTERS: Filters = { actor: "", action: "all", target: "", from: "", to: "" };

export default function AuditScreen() {
  const { t } = useTranslation();
  const { role } = useAdminAuth();
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<{ created_at: string; id: string } | null>(null);
  const [draft, setDraft] = useState<Filters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS);
  const [loadingMore, setLoadingMore] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const requestSeq = useRef(0);

  const loadPage = useCallback(
    async (
      filters: Filters,
      cursor: { created_at: string; id: string } | null,
      append: boolean,
    ) => {
      const seq = ++requestSeq.current;
      if (append) setLoadingMore(true);
      else setLoading(true);
      try {
        const page = await fetchAuditPage({
          pageSize: 50,
          cursor,
          actorSearch: filters.actor || undefined,
          action: filters.action === "all" ? null : filters.action,
          targetPattern: filters.target ? `%${filters.target}%` : null,
          from: filters.from || null,
          to: filters.to || null,
        });
        // Ignore stale responses (user changed filters / clicked faster).
        if (requestSeq.current !== seq) return;
        setRows((prev) => {
          const next = append ? [...prev, ...page.rows] : page.rows;
          // Dedupe by id so re-fetches never render the same row twice.
          const seen = new Set<string>();
          return next.filter((r) => {
            if (seen.has(r.id)) return false;
            seen.add(r.id);
            return true;
          });
        });
        setHasMore(page.hasMore);
        setNextCursor(page.nextCursor);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [],
  );

  useEffect(() => {
    // RoleGate below owns the UX denial; keep denied roles at zero fetches.
    if (role !== "super_admin") return;
    void loadPage(EMPTY_FILTERS, null, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  const applyFilters = useCallback(() => {
    setApplied(draft);
    void loadPage(draft, null, false);
  }, [draft, loadPage]);

  const clearFilters = useCallback(() => {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    void loadPage(EMPTY_FILTERS, null, false);
  }, [loadPage]);

  const loadMore = useCallback(() => {
    if (!nextCursor || loadingMore) return;
    void loadPage(applied, nextCursor, true);
  }, [nextCursor, loadingMore, applied, loadPage]);

  const toggleDiff = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  return (
    <RoleGate allowed={["super_admin"]}>
      <div className="space-y-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{t("adminAudit")}</h1>
          <p className="text-sm text-muted-foreground">{t("adminAuditSubtitle")}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
          <FormField id="audit-actor" label={t("adminAuditActor")}>
            <Input
              id="audit-actor"
              dir="ltr"
              value={draft.actor}
              onChange={(e) => setDraft({ ...draft, actor: e.target.value })}
              placeholder={t("adminAuditActorPlaceholder")}
            />
          </FormField>
          <FormField id="audit-action" label={t("adminAuditAction")}>
            <Select value={draft.action} onValueChange={(v) => setDraft({ ...draft, action: v })}>
              <SelectValue placeholder={t("adminAuditActionAll")} />
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("adminAuditActionAll")}</SelectItem>
                {AUDIT_ACTIONS.map((a: AuditAction) => (
                  <SelectItem key={a} value={a}>
                    {humanizeAction(a, t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          <FormField id="audit-target" label={t("adminAuditTargetTable")}>
            <Input
              id="audit-target"
              dir="ltr"
              value={draft.target}
              onChange={(e) => setDraft({ ...draft, target: e.target.value })}
            />
          </FormField>
          <FormField id="audit-from" label={t("adminAuditFrom")}>
            <Input
              id="audit-from"
              type="date"
              dir="ltr"
              value={draft.from}
              onChange={(e) => setDraft({ ...draft, from: e.target.value })}
            />
          </FormField>
          <FormField id="audit-to" label={t("adminAuditTo")}>
            <Input
              id="audit-to"
              type="date"
              dir="ltr"
              value={draft.to}
              onChange={(e) => setDraft({ ...draft, to: e.target.value })}
            />
          </FormField>
        </div>
        <div className="flex gap-2">
          <Button onClick={applyFilters}>{t("adminAuditApply")}</Button>
          <Button variant="outline" onClick={clearFilters}>
            {t("adminAuditClear")}
          </Button>
        </div>

        {loading ? (
          <div aria-busy="true" className="space-y-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState title={t("adminAudit")} description={t("adminAuditEmpty")} />
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label={t("adminAudit")}
            className="max-h-[60vh] overflow-auto rounded-lg border"
          >
            <Table>
              <TableHeader className="sticky top-0 bg-background">
                <TableRow>
                  <TableHead scope="col">{t("adminAuditWhen")}</TableHead>
                  <TableHead scope="col">{t("adminAuditActor")}</TableHead>
                  <TableHead scope="col">{t("adminAuditAction")}</TableHead>
                  <TableHead scope="col">{t("adminAuditTarget")}</TableHead>
                  <TableHead scope="col">{t("adminAuditDiff")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => {
                  const open = expanded.has(r.id);
                  const hasDiff = r.diff != null;
                  return (
                    <TableRow key={r.id}>
                      <TableCell dir="ltr" className="whitespace-nowrap">
                        {formatWhen(r.created_at)}
                      </TableCell>
                      <TableCell dir="ltr">{r.actor_email ?? t("adminAuditSystemActor")}</TableCell>
                      <TableCell>
                        <span title={r.action}>{humanizeAction(r.action, t)}</span>
                      </TableCell>
                      <TableCell>
                        <span dir="ltr">
                          {r.target_table ?? "—"}
                          {r.target_table ? `#${shortId(r.target_id)}` : ""}
                        </span>
                      </TableCell>
                      <TableCell>
                        {hasDiff ? (
                          <div className="space-y-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => toggleDiff(r.id)}
                              aria-expanded={open}
                            >
                              {open ? (
                                <ChevronDown aria-hidden="true" className="size-4" />
                              ) : (
                                <ChevronRight
                                  aria-hidden="true"
                                  className="size-4 rtl:rotate-180"
                                />
                              )}
                              {open ? t("adminAuditHideDiff") : t("adminAuditShowDiff")}
                            </Button>
                            {open ? (
                              <pre
                                dir="ltr"
                                className="overflow-auto rounded bg-muted p-4 font-mono text-xs leading-relaxed text-start"
                              >
                                {JSON.stringify(r.diff, null, 2)}
                              </pre>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">{t("adminAuditDiffEmpty")}</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}

        {hasMore ? (
          <div>
            <Button variant="outline" onClick={loadMore} disabled={loadingMore}>
              {loadingMore ? t("adminLoading") : t("adminAuditLoadMore")}
            </Button>
          </div>
        ) : null}
      </div>
    </RoleGate>
  );
}
