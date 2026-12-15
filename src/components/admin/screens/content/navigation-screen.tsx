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
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { isSafeHref } from "@/lib/admin/url-validation";
import { supabase } from "@/integrations/supabase/client";
import { isSupabaseConfigured } from "@/config/env";
import { useAdminAuth } from "@/lib/admin/auth";

const ALLOWED = ["super_admin", "lead_manager", "content_editor", "viewer"] as const;

export default function NavigationContentScreen() {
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
      const { data } = await supabase.from("nav_links").select("*").order("sort_order");
      setRows(data ?? []);
      setLoading(false);
    })();
  }, []);

  async function save() {
    setSaving(true);
    try {
      if (isSupabaseConfigured) {
        for (const r of rows) {
          const { error } = await supabase.from("nav_links").update(r).eq("id", r.id);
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
        const { error } = await supabase.from("nav_links").delete().eq("id", r.id);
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

  const visibleByLoc = (loc: string) =>
    rows.filter((r) => r.location === loc && r.is_visible).length;

  function list(loc: string) {
    const locRows = rows.map((r, i) => ({ r, i })).filter((x) => x.r.location === loc);
    return (
      <div className="space-y-2">
        {locRows.length === 0 ? (
          <EmptyState title={t("adminNoContent")} />
        ) : (
          locRows.map(({ r, i }) => (
            <div key={r.id} className="flex flex-wrap items-end gap-2 rounded border p-3">
              <FormField id={`nav-${r.id}-label-en`} label={t("adminNavLabelEn")}>
                <Input
                  id={`nav-${r.id}-label-en`}
                  className="w-36"
                  disabled={!canWrite}
                  value={r.label_en ?? ""}
                  onChange={(e) => set(i, { label_en: e.target.value })}
                  placeholder={t("adminNavLabelEn")}
                />
              </FormField>
              <FormField id={`nav-${r.id}-label-ar`} label={t("adminNavLabelAr")}>
                <Input
                  id={`nav-${r.id}-label-ar`}
                  className="w-36"
                  dir="rtl"
                  lang="ar"
                  disabled={!canWrite}
                  value={r.label_ar ?? ""}
                  onChange={(e) => set(i, { label_ar: e.target.value })}
                  placeholder={t("adminNavLabelAr")}
                />
              </FormField>
              <FormField id={`nav-${r.id}-href`} label={t("adminNavHref")}>
                <Input
                  id={`nav-${r.id}-href`}
                  className="w-44"
                  dir="ltr"
                  disabled={!canWrite}
                  aria-invalid={!isSafeHref(r.href ?? "")}
                  value={r.href ?? ""}
                  onChange={(e) => set(i, { href: e.target.value })}
                  placeholder={t("adminNavHrefPlaceholder")}
                />
              </FormField>
              <FormField id={`nav-${r.id}-sort`} label={t("adminSortOrder")}>
                <Input
                  id={`nav-${r.id}-sort`}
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
                  id={`nav-${r.id}-visible`}
                  checked={!!r.is_visible}
                  disabled={!canWrite}
                  onCheckedChange={(v) => {
                    if (!v && visibleByLoc(loc) <= 1) {
                      if (!confirm(t("adminNavLastVisibleConfirm"))) return;
                    }
                    set(i, { is_visible: v });
                  }}
                />
                <Label htmlFor={`nav-${r.id}-visible`}>{t("adminVisible")}</Label>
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
          ))
        )}
      </div>
    );
  }

  return (
    <RoleGate allowed={ALLOWED}>
      <div className="space-y-4">
        <h1 className="text-xl font-semibold">{t("adminContentNavigation")}</h1>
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
        <Tabs defaultValue="header">
          <TabsList>
            <TabsTrigger value="header">{t("adminNavHeader")}</TabsTrigger>
            <TabsTrigger value="footer">{t("adminNavFooter")}</TabsTrigger>
          </TabsList>
          <TabsContent value="header" className="mt-3">
            {list("header")}
          </TabsContent>
          <TabsContent value="footer" className="mt-3">
            {list("footer")}
          </TabsContent>
        </Tabs>
        <Button
          disabled={!canWrite}
          aria-describedby={!canWrite ? "content-readonly-note" : undefined}
          onClick={async () => {
            const n = {
              label_en: "",
              label_ar: "",
              href: "/",
              location: "header" as const,
              sort_order: rows.length + 1,
              is_visible: true,
            };
            try {
              if (isSupabaseConfigured) {
                const { data, error } = await supabase
                  .from("nav_links")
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
          {t("adminAddLink")}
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
