/* eslint-disable @typescript-eslint/no-explicit-any -- supabase row shapes cast at seam; typed admin services land in ENG-W3-03 */
import * as React from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Lock } from "lucide-react";
import { RoleGate } from "../../role-gate";
import { SaveBar } from "../../save-bar";
import { EmptyState } from "../../empty-state";
import { FormField } from "../../form-field";
import { MediaPicker } from "../../media-picker";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { isSupabaseConfigured } from "@/config/env";
import { useAdminAuth } from "@/lib/admin/auth";

const ALLOWED = ["super_admin", "lead_manager", "content_editor", "viewer"] as const;
const TITLE_MAX = 60;
const DESC_MAX = 160;
const WARN_RATIO = 0.85;

export default function SeoContentScreen() {
  const { t } = useTranslation();
  const { role } = useAdminAuth();
  const canWrite = role === "super_admin" || role === "content_editor";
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
      const { data } = await supabase.from("seo_metadata").select("*").order("page_key");
      setRows(data ?? []);
      setLoading(false);
    })();
  }, []);

  async function save() {
    setSaving(true);
    try {
      if (isSupabaseConfigured) {
        for (const r of rows) {
          const { error } = await supabase.from("seo_metadata").update(r).eq("id", r.id);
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
        <h1 className="text-xl font-semibold">{t("adminContentSeo")}</h1>
        <p className="text-sm text-muted-foreground">{t("adminSeoHelp")}</p>
        {!canWrite ? (
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Lock aria-hidden="true" className="size-4 shrink-0" />
            {t("adminContentReadOnlyNote")}
          </p>
        ) : null}
        {rows.length === 0 ? (
          <EmptyState title={t("adminNoContent")} description={t("adminSeoEmptyFallback")} />
        ) : null}
        {rows.map((r, i) => {
          const titleLen = (r.title_en ?? "").length;
          const descLen = (r.description_en ?? "").length;
          return (
            <div key={r.id} className="space-y-2 rounded border p-3">
              <p className="font-mono text-sm" dir="ltr">
                {r.page_key}
              </p>
              <FormField id={`seo-${r.id}-title-en`} label={t("adminSeoTitleEn")}>
                <Input
                  id={`seo-${r.id}-title-en`}
                  disabled={!canWrite}
                  value={r.title_en ?? ""}
                  onChange={(e) => set(i, { title_en: e.target.value })}
                  placeholder={t("adminSeoTitleEn")}
                  maxLength={TITLE_MAX}
                  aria-describedby={`seo-${r.id}-title-counter`}
                />
              </FormField>
              <p
                id={`seo-${r.id}-title-counter`}
                className={cn(
                  "text-xs",
                  titleLen >= TITLE_MAX * WARN_RATIO ? "text-amber-600" : "text-muted-foreground",
                )}
                dir="ltr"
              >
                {titleLen}/{TITLE_MAX}
              </p>
              <FormField id={`seo-${r.id}-desc-en`} label={t("adminSeoDescriptionEn")}>
                <Textarea
                  id={`seo-${r.id}-desc-en`}
                  rows={2}
                  disabled={!canWrite}
                  value={r.description_en ?? ""}
                  onChange={(e) => set(i, { description_en: e.target.value })}
                  placeholder={t("adminSeoDescriptionEn")}
                  maxLength={DESC_MAX}
                  aria-describedby={`seo-${r.id}-desc-counter`}
                />
              </FormField>
              <p
                id={`seo-${r.id}-desc-counter`}
                className={cn(
                  "text-xs",
                  descLen >= DESC_MAX * WARN_RATIO ? "text-amber-600" : "text-muted-foreground",
                )}
                dir="ltr"
              >
                {descLen}/{DESC_MAX}
              </p>
              <MediaPicker
                id={`seo-${r.id}-og`}
                label={t("adminSeoOgImage")}
                disabled={!canWrite}
                value={r.og_image_url ?? ""}
                onChange={(v) => set(i, { og_image_url: v })}
                preview
              />
              <FormField id={`seo-${r.id}-canonical`} label={t("adminSeoCanonicalUrl")}>
                <Input
                  id={`seo-${r.id}-canonical`}
                  dir="ltr"
                  disabled={!canWrite}
                  value={r.canonical_url ?? ""}
                  onChange={(e) => set(i, { canonical_url: e.target.value })}
                  placeholder={t("adminSeoCanonicalUrl")}
                />
              </FormField>
            </div>
          );
        })}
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
