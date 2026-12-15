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
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { isSupabaseConfigured } from "@/config/env";
import { useAdminAuth } from "@/lib/admin/auth";

const ALLOWED = ["super_admin", "lead_manager", "content_editor", "viewer"] as const;

export default function ProcessContentScreen() {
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
      const { data } = await supabase.from("process_steps").select("*").order("sort_order");
      setRows(data ?? []);
      setLoading(false);
    })();
  }, []);

  async function save() {
    setSaving(true);
    try {
      if (isSupabaseConfigured) {
        for (const r of rows) {
          const { error } = await supabase.from("process_steps").update(r).eq("id", r.id);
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
        const { error } = await supabase.from("process_steps").delete().eq("id", r.id);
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
        <h1 className="text-xl font-semibold">{t("adminContentProcess")}</h1>
        <p className="text-sm text-muted-foreground">{t("adminProcessHelp")}</p>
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
          <div key={r.id} className="flex flex-wrap items-end gap-2 rounded border p-3">
            <span
              className="inline-flex size-7 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold"
              dir="ltr"
              aria-hidden="true"
            >
              {r.step_number ?? i + 1}
            </span>
            <FormField id={`process-${r.id}-title-en`} label={t("adminTitleEn")}>
              <Input
                id={`process-${r.id}-title-en`}
                className="w-40"
                disabled={!canWrite}
                value={r.title_en ?? ""}
                onChange={(e) => set(i, { title_en: e.target.value })}
                placeholder={t("adminTitleEn")}
              />
            </FormField>
            <FormField id={`process-${r.id}-title-ar`} label={t("adminTitleAr")}>
              <Input
                id={`process-${r.id}-title-ar`}
                className="w-40"
                dir="rtl"
                lang="ar"
                disabled={!canWrite}
                value={r.title_ar ?? ""}
                onChange={(e) => set(i, { title_ar: e.target.value })}
                placeholder={t("adminTitleAr")}
              />
            </FormField>
            <FormField id={`process-${r.id}-step`} label={t("adminStepNumber")}>
              <Input
                id={`process-${r.id}-step`}
                type="number"
                className="w-20"
                dir="ltr"
                disabled={!canWrite}
                value={r.step_number ?? i + 1}
                onChange={(e) =>
                  set(i, {
                    step_number: Number(e.target.value),
                    sort_order: Number(e.target.value),
                  })
                }
              />
            </FormField>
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
        ))}
        <Button
          disabled={!canWrite}
          aria-describedby={!canWrite ? "content-readonly-note" : undefined}
          onClick={async () => {
            const n = {
              title_en: "",
              title_ar: "",
              step_number: rows.length + 1,
              sort_order: rows.length + 1,
            };
            try {
              if (isSupabaseConfigured) {
                const { data, error } = await supabase
                  .from("process_steps")
                  .insert(n)
                  .select()
                  .single();
                if (error) throw error;
                if (data) setRows((prev) => [...prev, data]);
              } else setRows([...rows, { id: crypto.randomUUID(), ...n }]);
            } catch {
              toast.error(t("adminContentAddFailed"));
            }
          }}
        >
          {!canWrite ? <Lock aria-hidden="true" className="me-1 size-3.5" /> : null}
          {t("adminAddStep")}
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
