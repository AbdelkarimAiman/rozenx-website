/* eslint-disable @typescript-eslint/no-explicit-any -- supabase row shapes cast at seam; typed admin services land in ENG-W3-03 */
import * as React from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { RoleGate } from "../../role-gate";
import { SaveBar } from "../../save-bar";
import { MediaPicker } from "../../media-picker";
import { BilingualEditor } from "../../bilingual-editor";
import { FormField } from "../../form-field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { isSupabaseConfigured } from "@/config/env";
import { useAdminAuth } from "@/lib/admin/auth";

const ALLOWED = ["super_admin", "lead_manager", "content_editor", "viewer"] as const;
const TITLE_MAX_WORDS_EN = 8;
const TITLE_MAX_WORDS_AR = 7;

function wordCount(v: string): number {
  return v.trim() ? v.trim().split(/\s+/).length : 0;
}

export default function HeroContentScreen() {
  const { t } = useTranslation();
  const { role } = useAdminAuth();
  const canWrite = role === "super_admin" || role === "content_editor";
  const [loading, setLoading] = React.useState(true);
  const [value, setValue] = React.useState<any>({});
  const [dirty, setDirty] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    (async () => {
      if (!isSupabaseConfigured) {
        setLoading(false);
        return;
      }
      const { data } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "hero")
        .maybeSingle();
      setValue((data as any)?.value ?? {});
      setLoading(false);
    })();
  }, []);

  async function save() {
    setSaving(true);
    try {
      if (isSupabaseConfigured) {
        const payload = { ...value };
        // Drop dead keys edited by earlier builds; the public site reads
        // sub_* and cta_primary_href / cta_secondary_href.
        delete payload.cta_href;
        delete payload.subtitle_en;
        delete payload.subtitle_ar;
        const { error } = await supabase.rpc("update_site_settings", {
          p_key: "hero",
          p_value: payload,
        });
        if (error) throw error;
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

  const titleEnWords = wordCount(value.title_en ?? "");
  const titleArWords = wordCount(value.title_ar ?? "");

  return (
    <RoleGate allowed={ALLOWED}>
      <div className="space-y-4">
        <h1 className="text-xl font-semibold">{t("adminContentHero")}</h1>
        <BilingualEditor
          id="hero-title"
          label={t("adminHeroTitle")}
          requiredEn
          disabled={!canWrite}
          value={{ en: value.title_en ?? "", ar: value.title_ar ?? "" }}
          onChange={(v) => {
            setValue({ ...value, title_en: v.en, title_ar: v.ar });
            setDirty(true);
          }}
        />
        <p
          className={cn(
            "text-xs",
            titleEnWords > TITLE_MAX_WORDS_EN || titleArWords > TITLE_MAX_WORDS_AR
              ? "text-amber-600"
              : "text-muted-foreground",
          )}
        >
          <span dir="ltr">
            {t("adminHeroWords", { count: titleEnWords, max: TITLE_MAX_WORDS_EN })}
          </span>
          {" · "}
          <span dir="ltr">
            {t("adminHeroWords", { count: titleArWords, max: TITLE_MAX_WORDS_AR })}
          </span>
        </p>
        <BilingualEditor
          id="hero-subtitle"
          label={t("adminHeroSubtitle")}
          disabled={!canWrite}
          value={{ en: value.sub_en ?? "", ar: value.sub_ar ?? "" }}
          onChange={(v) => {
            setValue({ ...value, sub_en: v.en, sub_ar: v.ar });
            setDirty(true);
          }}
        />
        <MediaPicker
          id="hero-image"
          label={t("adminHeroImage")}
          disabled={!canWrite}
          value={value.image_url ?? ""}
          onChange={(v) => {
            setValue({ ...value, image_url: v });
            setDirty(true);
          }}
          preview
        />
        <FormField id="cta-primary-href" label={t("adminHeroCtaPrimaryHref")} dir="ltr">
          <Input
            id="cta-primary-href"
            dir="ltr"
            disabled={!canWrite}
            value={value.cta_primary_href ?? ""}
            onChange={(e) => {
              setValue({ ...value, cta_primary_href: e.target.value });
              setDirty(true);
            }}
          />
        </FormField>
        <FormField id="cta-secondary-href" label={t("adminHeroCtaSecondaryHref")} dir="ltr">
          <Input
            id="cta-secondary-href"
            dir="ltr"
            disabled={!canWrite}
            value={value.cta_secondary_href ?? ""}
            onChange={(e) => {
              setValue({ ...value, cta_secondary_href: e.target.value });
              setDirty(true);
            }}
          />
        </FormField>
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
