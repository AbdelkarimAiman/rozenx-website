"use client";

import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Copy, Paperclip, ArrowLeft } from "lucide-react";
import { useAdminAuth } from "@/lib/admin/auth";
import { useAdminLead } from "@/queries/use-admin-leads";
import { supabase } from "@/integrations/supabase/client";
import { RoleGate } from "../role-gate";
import { StatusBadge } from "../status-badge";
import { EmptyState } from "../empty-state";
import { FormField } from "../form-field";
import { SaveBar } from "../save-bar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  legalNext,
  updateLeadStatus,
  leadAttachmentSignedUrl,
  fetchLeadActivity,
  type Inquiry,
  type InquiryStatus,
  type LeadActivityRow,
} from "@/lib/admin/leads";

const STATUS_LABEL_KEY: Record<InquiryStatus, string> = {
  new: "adminLeadStatusNew",
  in_review: "adminLeadStatusInReview",
  contacted: "adminLeadStatusContacted",
  won: "adminLeadStatusWon",
  archived: "adminLeadStatusArchived",
};

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">{children}</CardContent>
    </Card>
  );
}

function FieldRow({
  label,
  value,
  dir,
}: {
  label: string;
  value: React.ReactNode;
  dir?: "ltr" | "rtl";
}) {
  return (
    <div className="space-y-1">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="text-sm" dir={dir}>
        {value ?? "—"}
      </div>
    </div>
  );
}

function humanizeAction(action: string): string {
  const map: Record<string, string> = {
    "lead.status": "Status changed",
    "lead.note": "Note saved",
    "lead.export": "Leads exported",
  };
  if (map[action]) return map[action];
  const rest = action.split(".", 2)[1] ?? action;
  return rest.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatWhen(iso: string, locale: string): string {
  return new Date(iso).toLocaleString(locale === "ar" ? "ar" : "en", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function LeadDetailContent({ leadId }: { leadId: string }) {
  const { t, i18n } = useTranslation();
  const { role } = useAdminAuth();
  const queryClient = useQueryClient();
  const roleKey = role ?? "";

  const detail = useAdminLead(roleKey, leadId);
  const lead = detail.data as Inquiry | undefined;

  const [status, setStatus] = useState<InquiryStatus | "">("");
  const [notes, setNotes] = useState("");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [attachmentBusy, setAttachmentBusy] = useState(false);
  const [activity, setActivity] = useState<LeadActivityRow[]>([]);
  const [activityDenied, setActivityDenied] = useState(false);
  const [activityLoaded, setActivityLoaded] = useState(false);

  const syncedLeadIdRef = useRef<string | null>(null);
  useEffect(() => {
    // Sync form fields once per lead; later refetches must not clobber edits.
    if (lead && syncedLeadIdRef.current !== lead.id) {
      syncedLeadIdRef.current = lead.id;
      setStatus(lead.status);
      setNotes(lead.internal_notes ?? "");
    }
  }, [lead]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setActivityLoaded(false);
      setActivityDenied(false);
      const result = await fetchLeadActivity(leadId);
      if (cancelled) return;
      if (result.rows.length === 0) {
        // G4: audit_logs is super_admin-only (tenancy fallback for lead_manager).
        setActivityDenied(role !== "super_admin");
      }
      setActivity(result.rows);
      setActivityLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [leadId, role]);

  const copyText = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(t("adminLeadCopied"));
    } catch {
      toast.error(t("adminLeadCopyFailed"));
    }
  };

  const openAttachment = async () => {
    if (!lead?.attachment_url) return;
    setAttachmentBusy(true);
    const { url, error } = await leadAttachmentSignedUrl(lead.attachment_url);
    setAttachmentBusy(false);
    if (error || !url) {
      toast.error(t("adminLeadAttachmentFailed"));
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const currentStatus = (lead?.status ?? "") as InquiryStatus | "";
  const legalTargets = currentStatus ? legalNext(currentStatus) : [];
  const isDirty = !!lead && (status !== lead.status || notes !== (lead.internal_notes ?? ""));

  const save = async () => {
    if (!lead || !status) return;
    setSaving(true);
    const result = await updateLeadStatus(lead.id, status, notes);
    setSaving(false);
    if (!result.ok) {
      if (result.code === "23514") toast.error(t("adminLeadIllegalTransition"));
      else toast.error(t("adminLeadSaveFailed"));
      return;
    }
    toast.success(t("adminLeadSaved"));
    setSavedAt(formatWhen(new Date().toISOString(), i18n.language));
    await queryClient.invalidateQueries({ queryKey: ["admin_leads", roleKey] });
    await queryClient.invalidateQueries({ queryKey: ["admin_lead", roleKey, lead.id] });
    // Refresh the audit timeline after the RPC wrote its row.
    const fresh = await fetchLeadActivity(lead.id);
    setActivity(fresh.rows);
  };

  const discard = () => {
    if (!lead) return;
    setStatus(lead.status);
    setNotes(lead.internal_notes ?? "");
  };

  if (detail.isLoading) {
    return (
      <div aria-busy="true" className="space-y-3">
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (detail.isError || !lead) {
    return (
      <div role="alert" className="space-y-3">
        <EmptyState title={t("adminLeadLoadFailed")} />
        <Button variant="outline" onClick={() => void detail.refetch()}>
          {t("adminRetry")}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-24">
      <DetailSection title={t("adminLeadInquirer")}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FieldRow label={t("adminLeadsColName")} value={lead.full_name} />
          <FieldRow label={t("adminLeadsColCompany")} value={lead.company} />
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              {t("adminLoginEmail")}
            </p>
            <div className="flex items-center gap-2">
              <a href={`mailto:${lead.email}`} dir="ltr" className="text-sm underline">
                {lead.email}
              </a>
              <Button
                size="icon"
                variant="ghost"
                className="size-11 md:size-9"
                onClick={() => void copyText(lead.email)}
                aria-label={t("adminLeadCopyEmail")}
              >
                <Copy aria-hidden="true" className="size-4" />
              </Button>
            </div>
          </div>
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              {t("adminLeadsColTimeline")}
            </p>
            {lead.phone ? (
              <div className="flex items-center gap-2">
                <a href={`tel:${lead.phone}`} dir="ltr" className="text-sm underline">
                  {lead.phone}
                </a>
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-11 md:size-9"
                  onClick={() => void copyText(lead.phone ?? "")}
                  aria-label={t("adminLeadCopyPhone")}
                >
                  <Copy aria-hidden="true" className="size-4" />
                </Button>
              </div>
            ) : (
              <p className="text-sm">—</p>
            )}
          </div>
        </div>
      </DetailSection>

      <DetailSection title={t("adminLeadInquiry")}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FieldRow label={t("adminLeadsColProjectType")} value={lead.project_type} />
          <FieldRow label={t("adminLeadsColSolution")} value={lead.solution_interest} />
          <FieldRow label={t("adminLeadsColBudget")} value={lead.budget_range} />
          <FieldRow label={t("adminLeadsColTimeline")} value={lead.timeline} />
          <FieldRow label={t("adminLeadsColLocale")} value={lead.source_locale} dir="ltr" />
          <FieldRow label={t("adminLeadInquiry")} value={lead.referral_source} />
          <FieldRow
            label={t("adminLeadsColReceived")}
            value={formatWhen(lead.created_at, i18n.language)}
            dir="ltr"
          />
        </div>
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            {t("adminLeadInquiry")}
          </p>
          <p className="whitespace-pre-wrap rounded bg-muted p-3 text-sm">{lead.message}</p>
        </div>
      </DetailSection>

      {lead.attachment_url ? (
        <DetailSection title={t("adminLeadAttachment")}>
          <div className="space-y-2">
            <Button
              variant="outline"
              onClick={() => void openAttachment()}
              disabled={attachmentBusy}
            >
              <Paperclip aria-hidden="true" className="size-4" />
              {attachmentBusy ? "…" : t("adminLeadViewAttachment")}
            </Button>
            <p className="text-xs text-muted-foreground">{t("adminLeadAttachmentExpires")}</p>
          </div>
        </DetailSection>
      ) : null}

      <DetailSection title={t("adminLeadPipeline")}>
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={lead.status} label={t(STATUS_LABEL_KEY[lead.status])} />
          <FormField id="lead-status" label={t("adminLeadsFilterStatus")}>
            <Select value={status} onValueChange={(v) => setStatus(v as InquiryStatus)}>
              <SelectTrigger id="lead-status" className="w-48">
                <SelectValue
                  placeholder={t(STATUS_LABEL_KEY[lead.status] ?? "adminLeadStatusNew")}
                />
              </SelectTrigger>
              <SelectContent>
                {legalTargets.map((target) => (
                  <SelectItem key={target} value={target}>
                    {t(STATUS_LABEL_KEY[target as InquiryStatus])}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        </div>
      </DetailSection>

      <DetailSection title={t("adminLeadNotes")}>
        <FormField id="lead-notes" label={t("adminLeadNotes")} hint={t("adminLeadNotesHint")}>
          <Textarea
            id="lead-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={6}
          />
          <p className="text-xs text-muted-foreground">{t("adminLeadNotesHint")}</p>
        </FormField>
      </DetailSection>

      <DetailSection title={t("adminLeadActivity")}>
        {!activityLoaded ? (
          <div aria-busy="true" className="space-y-2">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-full" />
          </div>
        ) : activityDenied ? (
          <p className="text-sm text-muted-foreground">{t("adminLeadActivityFallback")}</p>
        ) : activity.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("adminLeadActivityEmpty")}</p>
        ) : (
          <ul className="space-y-2">
            {activity.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-baseline gap-2 text-sm">
                <span className="font-medium">
                  {entry.actor_email ? (
                    <span dir="ltr">{entry.actor_email}</span>
                  ) : (
                    t("adminAuditSystemActor")
                  )}
                </span>
                <span title={entry.action}>{humanizeAction(entry.action)}</span>
                <span dir="ltr" className="text-xs text-muted-foreground tabular-nums">
                  {formatWhen(entry.created_at, i18n.language)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </DetailSection>

      <SaveBar
        dirty={isDirty}
        saving={saving}
        {...(savedAt ? { lastSaved: savedAt } : {})}
        onSave={() => void save()}
        onDiscard={discard}
      />
    </div>
  );
}

export default function LeadDetailScreen() {
  const { t } = useTranslation();
  const { id } = useParams({ strict: false }) as { id?: string };
  const navigate = useNavigate();

  const isDesktop =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(min-width: 1024px)").matches;

  const close = () => {
    void navigate({ to: "/admin/leads" });
  };

  if (!id) {
    return (
      <RoleGate allowed={["super_admin", "lead_manager"]}>
        <EmptyState title={t("adminLeadNotFound")} />
      </RoleGate>
    );
  }

  if (isDesktop) {
    return (
      <RoleGate allowed={["super_admin", "lead_manager"]}>
        <Sheet open onOpenChange={(open) => !open && close()}>
          {/* F5 primitive limitation (recorded, Wave 3 Phase 3.5): ui/sheet.tsx
              only exposes physical sides (left/right/top/bottom) — there is no
              logical inline-end token, and the primitive is outside this
              batch's file ownership. RTL-verified fallback: the drawer docks
              on the physical right in both locales while its inner content
              uses logical props (close button at end-4). */}
          <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
            <SheetHeader>
              <SheetTitle>{t("adminLeadDetail")}</SheetTitle>
              <SheetDescription>{t("adminLeadInquirer")}</SheetDescription>
            </SheetHeader>
            <LeadDetailContent leadId={id} />
          </SheetContent>
        </Sheet>
      </RoleGate>
    );
  }

  return (
    <RoleGate allowed={["super_admin", "lead_manager"]}>
      <div className="space-y-4">
        <div>
          <Button variant="ghost" size="sm" asChild className="min-h-11">
            <Link to="/admin/leads">
              <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
              {t("adminLeadBack")}
            </Link>
          </Button>
          <h1 className="text-xl font-semibold tracking-tight">{t("adminLeadDetail")}</h1>
        </div>
        <LeadDetailContent leadId={id} />
      </div>
    </RoleGate>
  );
}
