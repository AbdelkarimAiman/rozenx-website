/* eslint-disable @typescript-eslint/no-explicit-any -- supabase row shapes cast at seam; typed admin services land in ENG-W3-03 */
import * as React from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Lock } from "lucide-react";
import { RoleGate } from "../../role-gate";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { isSupabaseConfigured } from "@/config/env";
import { useAdminAuth } from "@/lib/admin/auth";

const ALLOWED = ["super_admin", "lead_manager", "content_editor", "viewer"] as const;
const ORDER = ["hero", "services", "solutions", "process", "portfolio", "faq", "contact", "footer"];

export default function SectionsContentScreen() {
  const { t } = useTranslation();
  const { role } = useAdminAuth();
  const canWrite = role === "super_admin" || role === "content_editor";
  const [rows, setRows] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    (async () => {
      if (!isSupabaseConfigured) {
        setLoading(false);
        return;
      }
      const { data } = await supabase.from("sections_visibility").select("*");
      const sorted = [...(data ?? [])].sort(
        (a: any, b: any) => ORDER.indexOf(a.section_id) - ORDER.indexOf(b.section_id),
      );
      setRows(sorted);
      setLoading(false);
    })();
  }, []);

  // Non-optimistic (ENG C4): apply the new visibility only after the RPC
  // succeeds; on failure keep the prior value and surface an error.
  async function toggle(row: any, next: boolean) {
    try {
      if (isSupabaseConfigured) {
        const { error: rpcError } = await supabase.rpc("toggle_section_visibility", {
          p_section_id: row.section_id,
          p_is_visible: next,
        });
        if (rpcError) throw rpcError;
      }
      setError(null);
      setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, is_visible: next } : r)));
    } catch {
      setError(t("adminSectionsToggleFailed"));
      toast.error(t("adminSectionsToggleFailed"));
    }
  }

  if (loading) return <div aria-busy="true" className="h-40 rounded bg-muted animate-pulse" />;

  return (
    <RoleGate allowed={ALLOWED}>
      <div className="space-y-4">
        <h1 className="text-xl font-semibold">{t("adminContentSections")}</h1>
        {!canWrite ? (
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Lock aria-hidden="true" className="size-4 shrink-0" />
            {t("adminContentReadOnlyNote")}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        {rows.map((r) => (
          <div
            key={r.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded border p-3"
          >
            <div>
              <p className="font-medium capitalize">{r.section_id}</p>
              <p className="text-xs text-muted-foreground">
                {t("adminSectionsLastChanged", {
                  by: r.updated_by ?? t("adminSectionsUnknown"),
                  date: r.updated_at ? new Date(r.updated_at).toLocaleString() : "—",
                })}
              </p>
              {r.section_id === "contact" && !r.is_visible ? (
                <p className="text-xs text-amber-600">{t("adminSectionsContactHidden")}</p>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              {!canWrite ? (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Lock aria-hidden="true" className="size-3.5 shrink-0" />
                  {t("adminReadOnlyReason")}
                </span>
              ) : null}
              <Switch
                checked={!!r.is_visible}
                disabled={!canWrite}
                onCheckedChange={(v) => toggle(r, v)}
                aria-label={t("adminSectionsToggle", { section: r.section_id })}
              />
            </div>
          </div>
        ))}
      </div>
    </RoleGate>
  );
}
