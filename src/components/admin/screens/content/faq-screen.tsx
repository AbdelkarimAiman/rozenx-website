/* eslint-disable @typescript-eslint/no-explicit-any -- supabase row shapes cast at seam; typed admin services land in ENG-W3-03 */
import * as React from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Lock } from "lucide-react";
import { RoleGate } from "../../role-gate";
import { SaveBar } from "../../save-bar";
import { EmptyState } from "../../empty-state";
import { FormField } from "../../form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { isSupabaseConfigured } from "@/config/env";
import { useAdminAuth } from "@/lib/admin/auth";

const ALLOWED = ["super_admin", "lead_manager", "content_editor", "viewer"] as const;

export default function FaqContentScreen() {
  const { t } = useTranslation();
  const { role } = useAdminAuth();
  const canWrite = role === "super_admin" || role === "content_editor";
  const isSuper = role === "super_admin";
  const [rows, setRows] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [dirty, setDirty] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    (async () => {
      if (!isSupabaseConfigured) {
        setLoading(false);
        return;
      }
      const { data } = await supabase.from("faqs").select("*").order("sort_order");
      setRows(data ?? []);
      setLoading(false);
    })();
  }, []);

  async function save() {
    setSaving(true);
    try {
      if (isSupabaseConfigured) {
        for (const r of rows) {
          const { error } = await supabase.from("faqs").update(r).eq("id", r.id);
          if (error) throw error;
        }
      }
      toast.success(t("adminContentSaved"));
      setDirty(false);
    } catch {
      toast.error(t("adminContentSaveFailed"));
    } finally {
      setSaving(false);
    }
  }

  async function removeRow(r: any) {
    try {
      if (isSupabaseConfigured) {
        const { error } = await supabase.from("faqs").delete().eq("id", r.id);
        if (error) throw error;
      }
      setRows((prev) => prev.filter((x) => x.id !== r.id));
    } catch {
      toast.error(t("adminDeleteFailed"));
    }
  }

  if (loading) return <div aria-busy="true" className="h-40 rounded bg-muted animate-pulse" />;

  const set = (i: number, patch: any) => {
    const n = [...rows];
    n[i] = { ...n[i], ...patch };
    setRows(n);
    setDirty(true);
  };

  return (
    <RoleGate allowed={ALLOWED}>
      <div className="space-y-4">
        <h1 className="text-xl font-semibold">{t("adminContentFaq")}</h1>
        {!canWrite ? (
          <p
            id="content-readonly-note"
            className="flex items-center gap-1.5 text-sm text-muted-foreground"
          >
            <Lock aria-hidden="true" className="size-4 shrink-0" />
            {t("adminContentReadOnlyNote")}
          </p>
        ) : null}
        {!isSuper ? (
          <p
            id="content-delete-super-only"
            className="flex items-center gap-1.5 text-sm text-muted-foreground"
          >
            <Lock aria-hidden="true" className="size-4 shrink-0" />
            {t("adminDeleteSuperOnly")}
          </p>
        ) : null}
        {rows.length === 0 ? <EmptyState title={t("adminNoContent")} /> : null}
        {rows.map((r, i) => (
          <div key={r.id} className="space-y-2 rounded border p-3">
            <div className="flex flex-wrap items-end gap-2">
              <FormField
                id={`faq-${r.id}-question-en`}
                label={t("adminQuestionEn")}
                className="flex-1"
              >
                <Input
                  id={`faq-${r.id}-question-en`}
                  disabled={!canWrite}
                  value={r.question_en ?? ""}
                  onChange={(e) => set(i, { question_en: e.target.value })}
                  placeholder={t("adminQuestionEn")}
                />
              </FormField>
              <FormField
                id={`faq-${r.id}-question-ar`}
                label={t("adminQuestionAr")}
                className="flex-1"
              >
                <Input
                  id={`faq-${r.id}-question-ar`}
                  dir="rtl"
                  lang="ar"
                  disabled={!canWrite}
                  value={r.question_ar ?? ""}
                  onChange={(e) => set(i, { question_ar: e.target.value })}
                  placeholder={t("adminQuestionAr")}
                />
              </FormField>
              <FormField id={`faq-${r.id}-sort`} label={t("adminSortOrder")}>
                <Input
                  id={`faq-${r.id}-sort`}
                  type="number"
                  className="w-20"
                  dir="ltr"
                  disabled={!canWrite}
                  value={r.sort_order ?? 0}
                  onChange={(e) => set(i, { sort_order: Number(e.target.value) })}
                />
              </FormField>
              <div className="flex items-center gap-2 pb-2">
                <Switch
                  id={`faq-${r.id}-published`}
                  checked={!!r.is_published}
                  disabled={!canWrite}
                  onCheckedChange={(v) => set(i, { is_published: v })}
                />
                <Label htmlFor={`faq-${r.id}-published`}>{t("adminPublished")}</Label>
              </div>
              <Button
                variant="destructive"
                size="sm"
                disabled={!isSuper}
                aria-describedby={!isSuper ? "content-delete-super-only" : undefined}
                onClick={() => removeRow(r)}
              >
                {!isSuper ? <Lock aria-hidden="true" className="me-1 size-3.5" /> : null}
                {t("adminDelete")}
              </Button>
            </div>
            <FormField id={`faq-${r.id}-answer-en`} label={t("adminAnswerEn")}>
              <Textarea
                id={`faq-${r.id}-answer-en`}
                rows={3}
                disabled={!canWrite}
                value={r.answer_en ?? ""}
                onChange={(e) => set(i, { answer_en: e.target.value })}
                placeholder={t("adminAnswerEn")}
              />
            </FormField>
            <FormField id={`faq-${r.id}-answer-ar`} label={t("adminAnswerAr")}>
              <Textarea
                id={`faq-${r.id}-answer-ar`}
                rows={3}
                dir="rtl"
                lang="ar"
                disabled={!canWrite}
                value={r.answer_ar ?? ""}
                onChange={(e) => set(i, { answer_ar: e.target.value })}
                placeholder={t("adminAnswerAr")}
              />
            </FormField>
          </div>
        ))}
        <Button
          disabled={!canWrite}
          aria-describedby={!canWrite ? "content-readonly-note" : undefined}
          onClick={async () => {
            const n = {
              question_en: "",
              question_ar: "",
              answer_en: "",
              answer_ar: "",
              sort_order: rows.length + 1,
              is_published: false,
            };
            try {
              if (isSupabaseConfigured) {
                const { data, error } = await supabase.from("faqs").insert(n).select().single();
                if (error) throw error;
                if (data) setRows((prev) => [...prev, data]);
              } else setRows([...rows, { id: crypto.randomUUID(), ...n }]);
            } catch {
              toast.error(t("adminContentAddFailed"));
            }
          }}
        >
          {!canWrite ? <Lock aria-hidden="true" className="me-1 size-3.5" /> : null}
          {t("adminAddFaq")}
        </Button>
        <SaveBar
          dirty={dirty}
          saving={saving}
          onSave={save}
          onDiscard={() => setDirty(false)}
          readOnly={!canWrite}
          readOnlyNote={t("adminContentReadOnlyNote")}
        />
      </div>
    </RoleGate>
  );
}
