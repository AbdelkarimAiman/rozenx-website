"use client";

import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAdminAuth } from "@/lib/admin/auth";
import { useAdminLeads, type LeadsFilters } from "@/queries/use-admin-leads";
import { RoleGate } from "../role-gate";
import { StatusBadge } from "../status-badge";
import { ConfirmDialog } from "../confirm-dialog";
import { EmptyState } from "../empty-state";
import { FormField } from "../form-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { LEAD_CSV_COLUMNS, leadsCsvFilename, LEAD_CSV_MAX_ROWS } from "@/lib/leads-csv";
import { legalNext, updateLeadStatus, type Inquiry, type InquiryStatus } from "@/lib/admin/leads";

const PAGE_SIZE = 25;
const STATUSES: InquiryStatus[] = ["new", "in_review", "contacted", "won", "archived"];

const STATUS_LABEL_KEY: Record<InquiryStatus, string> = {
  new: "adminLeadStatusNew",
  in_review: "adminLeadStatusInReview",
  contacted: "adminLeadStatusContacted",
  won: "adminLeadStatusWon",
  archived: "adminLeadStatusArchived",
};

const STATUS_ICON: Record<InquiryStatus, string> = {
  new: "●",
  in_review: "◐",
  contacted: "▸",
  won: "✓",
  archived: "—",
};

interface QueryFilters {
  selectedStatuses: InquiryStatus[];
  projectType: string; // "all" = no filter
  from: string;
  to: string;
  search: string;
}

function toQueryFilters(f: QueryFilters): LeadsFilters {
  const out: LeadsFilters = {};
  if (f.selectedStatuses.length) out.status = f.selectedStatuses;
  if (f.projectType !== "all") out.projectType = f.projectType;
  if (f.from) out.from = `${f.from}T00:00:00.000Z`;
  if (f.to) out.to = `${f.to}T23:59:59.999Z`;
  if (f.search.trim()) out.search = f.search.trim();
  return out;
}

function formatReceived(iso: string, locale: string): { relative: string; absolute: string } {
  const date = new Date(iso);
  const absolute = date.toLocaleString(locale === "ar" ? "ar" : "en", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60_000);
  let relative: string;
  if (minutes < 1) relative = "now";
  else if (minutes < 60) relative = `${minutes}m`;
  else if (minutes < 60 * 24) relative = `${Math.floor(minutes / 60)}h`;
  else relative = `${Math.floor(minutes / (60 * 24))}d`;
  return { relative, absolute };
}

export default function LeadsScreen() {
  return (
    <RoleGate allowed={["super_admin", "lead_manager"]}>
      <LeadsBody />
    </RoleGate>
  );
}

function LeadsBody() {
  const { t, i18n } = useTranslation();
  const { role, session } = useAdminAuth();
  const roleKey = role ?? "";
  const accessToken = session?.access_token ?? null;
  const navigate = useNavigate();
  const { id: routeId } = useParams({ strict: false }) as { id?: string };

  // Mobile + detail route → full-page detail takes over, hide the list (checked after hooks below).
  const isMobileViewport =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(max-width: 1023px)").matches;
  const hideList = !!routeId && isMobileViewport;

  const [draftStatuses, setDraftStatuses] = useState<InquiryStatus[]>([]);
  const [draftProjectType, setDraftProjectType] = useState("all");
  const [draftFrom, setDraftFrom] = useState("");
  const [draftTo, setDraftTo] = useState("");
  const [searchInput, setSearchInput] = useState("");

  const [applied, setApplied] = useState<QueryFilters>({
    selectedStatuses: [],
    projectType: "all",
    from: "",
    to: "",
    search: "",
  });

  const [rows, setRows] = useState<Inquiry[]>([]);
  const [cursor, setCursor] = useState<{ created_at: string; id: string } | null>(null);
  const [pendingCursor, setPendingCursor] = useState<{ created_at: string; id: string } | null>(
    null,
  );
  const [appending, setAppending] = useState(false);

  const filters = toQueryFilters(applied);
  const enabled = !!roleKey && !hideList && (cursor ? !!pendingCursor : true);
  const list = useAdminLeads(
    roleKey,
    {
      ...filters,
      pageSize: PAGE_SIZE,
      ...(cursor?.created_at ? { cursorCreatedAt: cursor.created_at } : {}),
      ...(cursor?.id ? { cursorId: cursor.id } : {}),
    },
    enabled,
  );

  const [projectTypes, setProjectTypes] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [lastSeenCount, setLastSeenCount] = useState<number | null>(null);
  const [newAnnouncement, setNewAnnouncement] = useState("");
  const seenIdsRef = useRef<Set<string>>(new Set());

  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportCount, setExportCount] = useState<number | null>(null);

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkTarget, setBulkTarget] = useState<InquiryStatus>("in_review");
  const [bulkMoving, setBulkMoving] = useState(false);

  const isFiltered =
    applied.selectedStatuses.length > 0 ||
    applied.projectType !== "all" ||
    applied.from !== "" ||
    applied.to !== "" ||
    applied.search.trim() !== "";

  // Debounce text search into applied filters (search text stays in state, never URL).
  useEffect(() => {
    const handle = setTimeout(() => {
      setApplied((prev) => (prev.search === searchInput ? prev : { ...prev, search: searchInput }));
    }, 300);
    return () => clearTimeout(handle);
  }, [searchInput]);

  // Distinct project types for the filter select (best-effort).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await supabase.from("inquiries").select("project_type").limit(500);
        if (cancelled || !data) return;
        const distinct = Array.from(
          new Set(
            data
              .map((r) => r.project_type)
              .filter((v): v is string => typeof v === "string" && v.length > 0),
          ),
        ).sort();
        if (distinct.length) setProjectTypes(distinct);
      } catch {
        // Best-effort filter options; the select falls back to "All types".
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Merge first-page/poll results (dedupe by id); append next keyset page.
  useEffect(() => {
    if (list.data !== undefined) {
      const page = list.data as Inquiry[];
      if (cursor === null) {
        setRows(page);
        seenIdsRef.current = new Set(page.map((r) => r.id));
      } else if (appending) {
        setRows((prev) => {
          const existing = new Set(prev.map((r) => r.id));
          const next = [...prev, ...page.filter((r) => !existing.has(r.id))];
          return next;
        });
        setAppending(false);
        setPendingCursor(null);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list.data]);

  // "N new inquiries" live announcement on poll increases.
  useEffect(() => {
    if (cursor !== null) return;
    if (lastSeenCount !== null && list.data && list.data.length > lastSeenCount) {
      const added = list.data.length - lastSeenCount;
      setNewAnnouncement(t("adminLeadsNewAnnouncement", { count: added }));
    }
    if (list.data) setLastSeenCount(list.data.length);
  }, [list.data, lastSeenCount, cursor, t]);

  const hasMore = (list.data?.length ?? 0) >= PAGE_SIZE;

  const lastRow = rows[rows.length - 1] as Inquiry | undefined;
  const nextCursor = lastRow ? { created_at: lastRow.created_at, id: lastRow.id } : null;

  const applyFilters = () => {
    setApplied((prev) => ({
      ...prev,
      selectedStatuses: draftStatuses,
      projectType: draftProjectType,
      from: draftFrom,
      to: draftTo,
    }));
    setCursor(null);
    setPendingCursor(null);
    setRows([]);
    setSelectedIds(new Set());
    seenIdsRef.current = new Set();
    setLastSeenCount(null);
  };

  const clearFilters = () => {
    setDraftStatuses([]);
    setDraftProjectType("all");
    setDraftFrom("");
    setDraftTo("");
    setSearchInput("");
    setApplied({ selectedStatuses: [], projectType: "all", from: "", to: "", search: "" });
    setCursor(null);
    setPendingCursor(null);
    setRows([]);
    setLastSeenCount(null);
  };

  const loadMore = () => {
    if (!nextCursor || appending) return;
    setPendingCursor(nextCursor);
    setAppending(true);
    setCursor(nextCursor);
  };

  const openLead = (id: string, status: InquiryStatus) => {
    seenIdsRef.current.add(id);
    void navigate({ to: "/admin/leads/$id", params: { id } });
  };

  const toggleStatus = (status: InquiryStatus) => {
    setDraftStatuses((prev) =>
      prev.includes(status) ? prev.filter((s) => s !== status) : [...prev, status],
    );
  };

  const toggleSelect = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  // ---- CSV export ----
  const exportFiltersBody = () => ({
    status: applied.selectedStatuses,
    project_type: applied.projectType !== "all" ? applied.projectType : null,
    from: applied.from || null,
    to: applied.to || null,
    search: applied.search.trim() || null,
  });

  const filterSummary = () => {
    const parts: string[] = [];
    if (applied.selectedStatuses.length)
      parts.push(applied.selectedStatuses.map((s) => t(STATUS_LABEL_KEY[s])).join(", "));
    if (applied.projectType !== "all") parts.push(applied.projectType);
    if (applied.from) parts.push(t("adminLeadsFilterFrom") + ": " + applied.from);
    if (applied.to) parts.push(t("adminLeadsFilterTo") + ": " + applied.to);
    if (applied.search.trim()) parts.push(applied.search.trim());
    return parts.length ? parts.join(" · ") : t("adminLeadsFilterSummaryNone");
  };

  const estimateExportCount = async () => {
    setExportCount(null);
    let q = supabase.from("inquiries").select("id", { count: "exact", head: true });
    if (applied.selectedStatuses.length) q = q.in("status", applied.selectedStatuses as never[]);
    if (applied.projectType !== "all") q = q.eq("project_type", applied.projectType);
    if (applied.from) q = q.gte("created_at", `${applied.from}T00:00:00.000Z`);
    if (applied.to) q = q.lte("created_at", `${applied.to}T23:59:59.999Z`);
    if (applied.search.trim()) {
      const s = `%${applied.search.trim().replace(/[%_,()"]/g, "")}%`;
      q = q.or(`full_name.ilike.${s},email.ilike.${s},message.ilike.${s},company.ilike.${s}`);
    }
    const { count } = await q;
    setExportCount(count ?? 0);
  };

  const openExport = () => {
    setExportError(null);
    setExportCount(null);
    setExportOpen(true);
    void estimateExportCount();
  };

  const runExport = async () => {
    if (!accessToken) return;
    setExporting(true);
    setExportError(null);
    try {
      const url = new URL("/api/csv-export-leads", window.location.origin).href;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(exportFiltersBody()),
      });
      if (!res.ok) {
        setExportError(t("adminLeadsExportFailed"));
        toast.error(t("adminLeadsExportFailed"));
        return;
      }
      const blob = await res.blob();
      const filename = leadsCsvFilename(new Date());
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      setExportOpen(false);
    } catch {
      setExportError(t("adminLeadsExportFailed"));
      toast.error(t("adminLeadsExportFailed"));
    } finally {
      setExporting(false);
    }
  };

  // ---- Bulk status move ----
  const selectedRows = rows.filter((r) => selectedIds.has(r.id));
  const selectedCount = selectedIds.size;

  const bulkLegalTargets = () => {
    const common = STATUSES.filter(
      (target) =>
        selectedRows.length > 0 && selectedRows.every((r) => legalNext(r.status).includes(target)),
    );
    return common;
  };

  const runBulk = async () => {
    setBulkMoving(true);
    const failedIds: string[] = [];
    let moved = 0;
    for (const row of selectedRows) {
      const next = legalNext(row.status);
      if (!next.includes(bulkTarget)) {
        failedIds.push(row.id);
        continue;
      }
      const result = await updateLeadStatus(row.id, bulkTarget, null);
      if (result.ok) moved++;
      else failedIds.push(row.id);
    }
    setBulkMoving(false);
    setBulkOpen(false);
    if (failedIds.length) {
      toast.warning(
        `${t("adminLeadsBulkSummaryTitle")}: ${t("adminLeadsBulkSummary", {
          moved,
          failed: failedIds.length,
        })} (${failedIds.join(", ")})`,
      );
    } else {
      toast.success(t("adminLeadsBulkSuccess", { count: moved }));
    }
    setSelectedIds(new Set());
    void list.refetch();
  };

  if (hideList) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{t("adminLeads")}</h1>
          <p className="text-sm text-muted-foreground">{t("adminLeadsSubtitle")}</p>
        </div>
        <div className="flex gap-2">
          {selectedCount > 0 ? (
            <Button variant="outline" onClick={() => setBulkOpen(true)}>
              {t("adminLeadsBulkMove", { count: selectedCount })}
            </Button>
          ) : null}
          <Button variant="outline" onClick={openExport}>
            {t("adminLeadsExportCsv")}
          </Button>
        </div>
      </div>
      <span aria-live="polite" className="sr-only">
        {newAnnouncement}
      </span>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-[2fr_1fr_1fr_1fr_1fr] md:items-end">
        <FormField id="leads-search" label={t("adminLeadsSearch")}>
          <Input
            id="leads-search"
            dir="ltr"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t("adminLeadsSearch")}
          />
        </FormField>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">{t("adminLeadsFilterStatus")}</legend>
          <div className="flex flex-wrap gap-2">
            {STATUSES.map((status) => {
              const checked = draftStatuses.includes(status);
              return (
                <label key={status} className="flex items-center gap-1.5 text-sm">
                  <Checkbox
                    checked={checked}
                    onCheckedChange={() => toggleStatus(status)}
                    aria-label={t(STATUS_LABEL_KEY[status])}
                  />
                  <StatusBadge status={status} label={t(STATUS_LABEL_KEY[status])} />
                </label>
              );
            })}
          </div>
        </fieldset>
        <FormField id="leads-project-type" label={t("adminLeadsFilterProjectType")}>
          <Select value={draftProjectType} onValueChange={setDraftProjectType}>
            <SelectTrigger id="leads-project-type">
              <SelectValue placeholder={t("adminLeadsFilterAllProjectTypes")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("adminLeadsFilterAllProjectTypes")}</SelectItem>
              {projectTypes.map((p) => (
                <SelectItem key={p} value={p}>
                  {p}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField id="leads-from" label={t("adminLeadsFilterFrom")}>
          <Input
            id="leads-from"
            type="date"
            dir="ltr"
            value={draftFrom}
            onChange={(e) => setDraftFrom(e.target.value)}
          />
        </FormField>
        <FormField id="leads-to" label={t("adminLeadsFilterTo")}>
          <Input
            id="leads-to"
            type="date"
            dir="ltr"
            value={draftTo}
            onChange={(e) => setDraftTo(e.target.value)}
          />
        </FormField>
      </div>
      <div className="flex gap-2">
        <Button onClick={applyFilters}>{t("adminLeadsApply")}</Button>
        <Button variant="outline" onClick={clearFilters}>
          {t("adminLeadsClearFilters")}
        </Button>
      </div>

      {list.isLoading && rows.length === 0 ? (
        <div aria-busy="true" className="space-y-2">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      ) : list.isError && rows.length === 0 ? (
        <div role="alert" className="space-y-3">
          <p className="text-sm text-muted-foreground">{t("adminScreenError")}</p>
          <Button variant="outline" onClick={() => void list.refetch()}>
            {t("adminRetry")}
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title={isFiltered ? t("adminLeadsEmptyFiltered") : t("adminLeadsEmpty")}
          action={
            isFiltered ? (
              <Button variant="outline" onClick={clearFilters}>
                {t("adminLeadsClearFiltersCta")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div
            tabIndex={0}
            role="region"
            aria-label={t("adminLeads")}
            className="max-h-[60vh] overflow-auto rounded-lg border"
          >
            <Table>
              <TableHeader className="sticky top-0 bg-background">
                <TableRow>
                  <TableHead scope="col">
                    <span className="sr-only">{t("adminLeadsColSelect")}</span>
                  </TableHead>
                  <TableHead scope="col">{t("adminLeadsColReceived")}</TableHead>
                  <TableHead scope="col">{t("adminLeadsColName")}</TableHead>
                  <TableHead scope="col">{t("adminLeadsColCompany")}</TableHead>
                  <TableHead scope="col">{t("adminLeadsColProjectType")}</TableHead>
                  <TableHead scope="col">{t("adminLeadsColSolution")}</TableHead>
                  <TableHead scope="col">{t("adminLeadsColBudget")}</TableHead>
                  <TableHead scope="col">{t("adminLeadsColTimeline")}</TableHead>
                  <TableHead scope="col">{t("adminLeadsColStatus")}</TableHead>
                  <TableHead scope="col">{t("adminLeadsColLocale")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => {
                  const received = formatReceived(row.created_at, i18n.language);
                  const unread = row.status === "new" && !seenIdsRef.current.has(row.id);
                  const selected = selectedIds.has(row.id);
                  return (
                    <TableRow
                      key={row.id}
                      onClick={() => openLead(row.id, row.status)}
                      className="cursor-pointer data-[state=selected]:bg-muted/60"
                      data-state={selected ? "selected" : undefined}
                    >
                      <TableCell>
                        <Checkbox
                          checked={selected}
                          onCheckedChange={(v) => toggleSelect(row.id, v === true)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`${t("adminLeadsColSelect")} ${row.full_name}`}
                        />
                      </TableCell>
                      <TableCell dir="ltr" className="whitespace-nowrap tabular-nums">
                        <span title={received.absolute}>{received.relative}</span>
                        {unread ? (
                          <span
                            aria-hidden="true"
                            className="ms-2 inline-block size-2 rounded-full bg-blue-500 align-middle"
                          />
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <Link
                          to="/admin/leads/$id"
                          params={{ id: row.id }}
                          onClick={(e) => e.stopPropagation()}
                          className="font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {row.full_name}
                        </Link>
                      </TableCell>
                      <TableCell>{row.company ?? "—"}</TableCell>
                      <TableCell>{row.project_type ?? "—"}</TableCell>
                      <TableCell>{row.solution_interest ?? "—"}</TableCell>
                      <TableCell>{row.budget_range ?? "—"}</TableCell>
                      <TableCell>{row.timeline ?? "—"}</TableCell>
                      <TableCell>
                        <StatusBadge
                          status={row.status}
                          label={`${STATUS_ICON[row.status]} ${t(STATUS_LABEL_KEY[row.status])}`}
                        />
                      </TableCell>
                      <TableCell>
                        <span dir="ltr" className="uppercase">
                          {row.source_locale ?? "—"}
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {hasMore ? (
            <div>
              <Button variant="outline" onClick={loadMore} disabled={appending}>
                {appending ? "…" : t("adminLeadsLoadMore")}
              </Button>
            </div>
          ) : null}
        </>
      )}

      <ConfirmDialog
        open={exportOpen}
        onOpenChange={(v) => !exporting && setExportOpen(v)}
        title={t("adminLeadsExportTitle")}
        confirmLabel={exporting ? t("adminLeadsExporting") : t("adminLeadsExportConfirm")}
        cancelLabel={t("adminCancel")}
        onConfirm={() => void runExport()}
      >
        <div className="space-y-2 text-sm text-muted-foreground">
          <p>{t("adminLeadsExportSummary", { filters: filterSummary() })}</p>
          <p>
            {exportCount === null
              ? t("adminLeadsExportCountUnknown")
              : t("adminLeadsExportCount", { count: exportCount })}
          </p>
          <p dir="ltr">{t("adminLeadsExportColumns", { columns: LEAD_CSV_COLUMNS.join(", ") })}</p>
          <p>{t("adminLeadsExportExcluded")}</p>
          {exportCount !== null && exportCount > LEAD_CSV_MAX_ROWS ? (
            <p role="alert" className="text-destructive">
              {t("adminLeadsExportFailed")}
            </p>
          ) : null}
          {exportError ? (
            <p role="alert" className="text-destructive">
              {exportError}
            </p>
          ) : null}
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        open={bulkOpen}
        onOpenChange={(v) => !bulkMoving && setBulkOpen(v)}
        title={t("adminLeadsBulkMove", { count: selectedCount })}
        confirmLabel={bulkMoving ? "…" : t("adminLeadsBulkConfirm")}
        cancelLabel={t("adminCancel")}
        onConfirm={() => void runBulk()}
      >
        <FormField id="bulk-target" label={t("adminLeadsBulkTarget")}>
          <Select value={bulkTarget} onValueChange={(v) => setBulkTarget(v as InquiryStatus)}>
            <SelectTrigger id="bulk-target">
              <SelectValue placeholder={t("adminLeadsSelectFallback")} />
            </SelectTrigger>
            <SelectContent>
              {bulkLegalTargets().map((status) => (
                <SelectItem key={status} value={status}>
                  {t(STATUS_LABEL_KEY[status])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        {bulkLegalTargets().length === 0 ? (
          <p className="text-sm text-destructive">{t("adminLeadIllegalTransition")}</p>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
