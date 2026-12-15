import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, Lock } from "lucide-react";
import { toast } from "sonner";
import { useAdminAuth } from "@/lib/admin/auth";
import { isSafeHref } from "@/lib/admin/url-validation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SaveBar } from "../save-bar";
import { ConfirmDialog } from "../confirm-dialog";
import { FormField } from "../form-field";
import {
  deriveWhatsappUrl,
  fetchAllSettings,
  saveSettings,
  uploadBrandAsset,
  type BrandAssets,
  type ContactChannels,
  type Maintenance,
  type SettingsKey,
  type SiteDefaults,
} from "@/services/admin/settings.service";

type TabId = "contact" | "brand" | "defaults" | "maintenance";

const TAB_KEYS: Record<TabId, SettingsKey> = {
  contact: "contact_channels",
  brand: "brand_assets",
  defaults: "site_defaults",
  maintenance: "maintenance",
};

function s(v: unknown): string {
  return typeof v === "string" ? v : v == null ? "" : String(v);
}
function b(v: unknown): boolean {
  return v === true;
}

export default function SettingsScreen() {
  const { t } = useTranslation();
  const { role } = useAdminAuth();
  const canWrite = role === "super_admin" || role === "content_editor";
  const readOnlyNote = t("adminSettingsReadOnlyNote");

  const [contact, setContact] = useState<ContactChannels | null>(null);
  const [brand, setBrand] = useState<BrandAssets | null>(null);
  const [defaults, setDefaults] = useState<SiteDefaults | null>(null);
  const [maintenance, setMaintenance] = useState<Maintenance | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [dirty, setDirty] = useState<Record<TabId, boolean>>({
    contact: false,
    brand: false,
    defaults: false,
    maintenance: false,
  });

  const [confirmMaintenance, setConfirmMaintenance] = useState(false);
  const [pendingMaintenanceSave, setPendingMaintenanceSave] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const all = await fetchAllSettings();
        if (cancelled) return;
        const c = all.contact_channels as Record<string, unknown>;
        setContact({
          official_email: s(c["official_email"]),
          whatsapp_number: s(c["whatsapp_number"]),
          whatsapp_url: s(c["whatsapp_url"]),
          linkedin_url: s(c["linkedin_url"]),
          x_url: s(c["x_url"]),
          calendly_url: s(c["calendly_url"]),
          show_official_email: b(c["show_official_email"]),
          show_whatsapp: b(c["show_whatsapp"]),
          show_linkedin: b(c["show_linkedin"]),
          show_x: b(c["show_x"]),
          show_calendly: b(c["show_calendly"]),
        });
        const br = all.brand_assets as Record<string, unknown>;
        setBrand({
          logo_light_url: s(br["logo_light_url"]),
          logo_dark_url: s(br["logo_dark_url"]),
          favicon_url: s(br["favicon_url"]),
          og_default_image_url: s(br["og_default_image_url"]),
          logo_alt_en: s(br["logo_alt_en"]),
          logo_alt_ar: s(br["logo_alt_ar"]),
        });
        const d = all.site_defaults as Record<string, unknown>;
        setDefaults({
          site_name_en: s(d["site_name_en"]),
          site_name_ar: s(d["site_name_ar"]),
          tagline_en: s(d["tagline_en"]),
          tagline_ar: s(d["tagline_ar"]),
          default_locale: s(d["default_locale"]) || "en",
          default_theme: s(d["default_theme"]) || "system",
          twitter_handle: s(d["twitter_handle"]),
        });
        const m = all.maintenance as Record<string, unknown>;
        setMaintenance({
          is_enabled: b(m["is_enabled"]),
          message_en: s(m["message_en"]),
          message_ar: s(m["message_ar"]),
        });
      } catch {
        if (!cancelled) setError(t("adminSettingsLoadFailed"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // Initial load only; locale switches re-render chrome without refetching.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const whatsappDerived = useMemo(
    () => (contact ? deriveWhatsappUrl(contact.whatsapp_number ?? "") : ""),
    [contact],
  );

  async function persist(tab: TabId): Promise<void> {
    setSaving(true);
    try {
      if (tab === "contact" && contact) {
        await saveSettings("contact_channels", {
          ...contact,
          whatsapp_url: whatsappDerived || null,
        });
      } else if (tab === "brand" && brand) {
        await saveSettings("brand_assets", brand);
      } else if (tab === "defaults" && defaults) {
        await saveSettings("site_defaults", defaults);
      } else if (tab === "maintenance" && maintenance) {
        await saveSettings("maintenance", maintenance);
      }
      setDirty((d) => ({ ...d, [tab]: false }));
      toast.success(t("adminSettingsSaved"));
    } catch {
      toast.error(t("adminSettingsSaveFailed"));
    } finally {
      setSaving(false);
    }
  }

  function handleSave(tab: TabId) {
    if (!canWrite) return;
    // Validate URL fields before saving contact channels.
    if (tab === "contact" && contact) {
      const urls: Array<[string, string]> = [
        [t("adminSettingsWhatsAppUrl"), contact.whatsapp_url ?? ""],
        [t("adminSettingsLinkedInUrl"), contact.linkedin_url ?? ""],
        [t("adminSettingsXUrlShort"), contact.x_url ?? ""],
        [t("adminSettingsCalendlyUrl"), contact.calendly_url ?? ""],
      ];
      for (const [label, v] of urls) {
        if (v && !isSafeHref(v)) {
          toast.error(t("adminSettingsUrlInvalid", { label }));
          return;
        }
      }
      if (contact.official_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.official_email)) {
        toast.error(t("adminSettingsEmailInvalid"));
        return;
      }
    }
    if (tab === "brand" && brand) {
      const urls: Array<[string, string]> = [
        [t("adminSettingsLogoLight"), brand.logo_light_url],
        [t("adminSettingsLogoDark"), brand.logo_dark_url],
        [t("adminSettingsFavicon"), brand.favicon_url],
        [t("adminSettingsOgImage"), brand.og_default_image_url],
      ];
      for (const [label, v] of urls) {
        if (v && !isSafeHref(v)) {
          toast.error(t("adminSettingsUrlInvalid", { label }));
          return;
        }
      }
    }
    // Maintenance enable requires strong confirm.
    if (tab === "maintenance" && maintenance?.is_enabled) {
      setConfirmMaintenance(true);
      return;
    }
    void persist(tab);
  }

  function handleMaintenanceConfirm() {
    setConfirmMaintenance(false);
    setPendingMaintenanceSave(true);
    void persist("maintenance").finally(() => setPendingMaintenanceSave(false));
  }

  if (loading) {
    return (
      <div aria-busy="true" className="space-y-3 p-6">
        <div className="h-8 w-56 animate-pulse rounded bg-muted" />
        <div className="h-40 animate-pulse rounded bg-muted" />
      </div>
    );
  }

  if (error || !contact || !brand || !defaults || !maintenance) {
    return (
      <div className="space-y-4 p-6">
        <h1 className="text-xl font-semibold">{t("adminSettingsTitle")}</h1>
        <p role="alert" className="text-sm text-destructive">
          {error ?? t("adminSettingsUnavailable")}
        </p>
        <button
          type="button"
          className="rounded border px-3 py-1.5 text-sm"
          onClick={() => window.location.reload()}
        >
          {t("adminRetry")}
        </button>
      </div>
    );
  }

  const mark =
    (tab: TabId) =>
    (patch: Partial<ContactChannels & BrandAssets & SiteDefaults & Maintenance>) => {
      if (tab === "contact")
        setContact((c) => (c ? { ...c, ...(patch as Partial<ContactChannels>) } : c));
      if (tab === "brand") setBrand((c) => (c ? { ...c, ...(patch as Partial<BrandAssets>) } : c));
      if (tab === "defaults")
        setDefaults((c) => (c ? { ...c, ...(patch as Partial<SiteDefaults>) } : c));
      if (tab === "maintenance")
        setMaintenance((c) => (c ? { ...c, ...(patch as Partial<Maintenance>) } : c));
      setDirty((d) => ({ ...d, [tab]: true }));
    };

  const emptyWarnings: Array<{ key: string; label: string }> = [];
  if (contact.show_official_email && !contact.official_email)
    emptyWarnings.push({ key: "email", label: t("adminSettingsWarnEmailEmpty") });
  if (contact.show_whatsapp && !whatsappDerived)
    emptyWarnings.push({ key: "wa", label: t("adminSettingsWarnWhatsAppEmpty") });
  if (contact.show_linkedin && !contact.linkedin_url)
    emptyWarnings.push({ key: "li", label: t("adminSettingsWarnLinkedInEmpty") });
  if (contact.show_x && !contact.x_url)
    emptyWarnings.push({ key: "x", label: t("adminSettingsWarnXEmpty") });
  if (contact.show_calendly && !contact.calendly_url)
    emptyWarnings.push({ key: "cal", label: t("adminSettingsWarnCalendlyEmpty") });

  const renderTab = (tab: TabId) => (
    <>
      <div
        aria-hidden={!canWrite}
        className={canWrite ? undefined : "pointer-events-none opacity-60"}
      >
        {tab === "contact" && (
          <ContactTab
            contact={contact}
            set={mark("contact")}
            derived={whatsappDerived}
            disabled={!canWrite}
          />
        )}
        {tab === "brand" && <BrandTab brand={brand} set={mark("brand")} disabled={!canWrite} />}
        {tab === "defaults" && (
          <DefaultsTab defaults={defaults} set={mark("defaults")} disabled={!canWrite} />
        )}
        {tab === "maintenance" && (
          <MaintenanceTab
            maintenance={maintenance}
            set={mark("maintenance")}
            disabled={!canWrite}
          />
        )}
      </div>
      {tab === "contact" && emptyWarnings.length > 0 && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded border border-warning/40 bg-warning/10 p-3 text-sm"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <ul className="list-disc ps-4">
            {emptyWarnings.map((w) => (
              <li key={w.key}>{w.label}</li>
            ))}
          </ul>
        </div>
      )}
      {!canWrite && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="size-3.5" aria-hidden /> {readOnlyNote}
        </p>
      )}
      <SaveBar
        dirty={dirty[tab]}
        saving={saving || pendingMaintenanceSave}
        readOnly={!canWrite}
        readOnlyNote={readOnlyNote}
        onSave={() => handleSave(tab)}
        onDiscard={() => setDirty((d) => ({ ...d, [tab]: false }))}
      />
    </>
  );

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-xl font-semibold">{t("adminSettingsTitle")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("adminSettingsSubtitle")}</p>
      </div>
      <Tabs defaultValue="contact">
        <TabsList aria-label={t("adminSettingsSectionsLabel")}>
          <TabsTrigger value="contact">{t("adminSettingsTabContact")}</TabsTrigger>
          <TabsTrigger value="brand">{t("adminSettingsTabBrand")}</TabsTrigger>
          <TabsTrigger value="defaults">{t("adminSettingsTabDefaults")}</TabsTrigger>
          <TabsTrigger value="maintenance">{t("adminSettingsTabMaintenance")}</TabsTrigger>
        </TabsList>
        <TabsContent value="contact" className="pt-4">
          {renderTab("contact")}
        </TabsContent>
        <TabsContent value="brand" className="pt-4">
          {renderTab("brand")}
        </TabsContent>
        <TabsContent value="defaults" className="pt-4">
          {renderTab("defaults")}
        </TabsContent>
        <TabsContent value="maintenance" className="pt-4">
          {renderTab("maintenance")}
        </TabsContent>
      </Tabs>
      <ConfirmDialog
        open={confirmMaintenance}
        onOpenChange={setConfirmMaintenance}
        title={t("adminSettingsMaintenanceConfirmTitle")}
        description={t("adminSettingsMaintenanceConfirmDescription")}
        confirmLabel={t("adminSettingsMaintenanceConfirm")}
        cancelLabel={t("adminCancel")}
        destructive
        onConfirm={handleMaintenanceConfirm}
      />
    </div>
  );
}

function ChannelRow({
  id,
  label,
  showLabel,
  show,
  onShow,
  disabled,
  children,
}: {
  id: string;
  label: string;
  showLabel: string;
  show: boolean;
  onShow: (v: boolean) => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-2 rounded border p-3 sm:grid-cols-[1fr_auto] sm:items-end">
      <FormField id={id} label={label} dir="ltr">
        {children}
      </FormField>
      <label className="flex items-center gap-2 pb-2 text-sm">
        <Switch
          id={`${id}-show`}
          checked={show}
          onCheckedChange={onShow}
          disabled={disabled}
          aria-label={showLabel}
        />
        <span>{showLabel}</span>
      </label>
    </div>
  );
}

function ContactTab({
  contact,
  set,
  derived,
  disabled,
}: {
  contact: ContactChannels;
  set: (p: Partial<ContactChannels>) => void;
  derived: string;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3">
      <ChannelRow
        id="official_email"
        label={t("adminSettingsOfficialEmail")}
        showLabel={t("adminSettingsShowEmail")}
        show={contact.show_official_email}
        onShow={(v) => set({ show_official_email: v })}
        disabled={disabled ?? false}
      >
        <Input
          id="official_email"
          dir="ltr"
          type="email"
          value={contact.official_email}
          disabled={disabled}
          onChange={(e) => set({ official_email: e.target.value })}
        />
      </ChannelRow>
      <div className="space-y-3 rounded border p-3">
        <FormField
          id="whatsapp_number"
          label={t("adminSettingsWhatsAppNumber")}
          dir="ltr"
          hint={t("adminSettingsWhatsAppNumberHint")}
        >
          <Input
            id="whatsapp_number"
            dir="ltr"
            type="tel"
            value={contact.whatsapp_number ?? ""}
            disabled={disabled}
            onChange={(e) => set({ whatsapp_number: e.target.value })}
          />
        </FormField>
        <FormField id="whatsapp_url" label={t("adminSettingsWhatsAppUrlDerived")} dir="ltr">
          <Input
            id="whatsapp_url"
            dir="ltr"
            value={derived}
            readOnly
            aria-readonly="true"
            placeholder="https://wa.me/…"
          />
        </FormField>
        <label className="flex items-center gap-2 text-sm">
          <Switch
            checked={contact.show_whatsapp}
            onCheckedChange={(v) => set({ show_whatsapp: v })}
            disabled={disabled ?? false}
            aria-label={t("adminSettingsShowWhatsApp")}
          />
          <span>{t("adminSettingsShowWhatsApp")}</span>
        </label>
      </div>
      <ChannelRow
        id="linkedin_url"
        label={t("adminSettingsLinkedInUrl")}
        showLabel={t("adminSettingsShowLinkedIn")}
        show={contact.show_linkedin}
        onShow={(v) => set({ show_linkedin: v })}
        disabled={disabled ?? false}
      >
        <Input
          id="linkedin_url"
          dir="ltr"
          value={contact.linkedin_url ?? ""}
          disabled={disabled ?? false}
          onChange={(e) => set({ linkedin_url: e.target.value })}
          placeholder="https://linkedin.com/company/…"
        />
      </ChannelRow>
      <ChannelRow
        id="x_url"
        label={t("adminSettingsXUrl")}
        showLabel={t("adminSettingsShowX")}
        show={contact.show_x}
        onShow={(v) => set({ show_x: v })}
        disabled={disabled ?? false}
      >
        <Input
          id="x_url"
          dir="ltr"
          value={contact.x_url ?? ""}
          disabled={disabled ?? false}
          onChange={(e) => set({ x_url: e.target.value })}
          placeholder="https://x.com/…"
        />
      </ChannelRow>
      <ChannelRow
        id="calendly_url"
        label={t("adminSettingsCalendlyUrl")}
        showLabel={t("adminSettingsShowCalendly")}
        show={contact.show_calendly}
        onShow={(v) => set({ show_calendly: v })}
        disabled={disabled ?? false}
      >
        <Input
          id="calendly_url"
          dir="ltr"
          value={contact.calendly_url ?? ""}
          disabled={disabled ?? false}
          onChange={(e) => set({ calendly_url: e.target.value })}
          placeholder="https://calendly.com/…"
        />
      </ChannelRow>
    </div>
  );
}

function BrandUpload({
  id,
  label,
  hint,
  value,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  disabled?: boolean;
  onChange: (v: string) => void;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setBusy(true);
    try {
      const url = await uploadBrandAsset(f, "brand");
      onChange(url);
      toast.success(t("adminSettingsImageUploaded"));
    } catch {
      toast.error(t("adminSettingsUploadFailed"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          id={id}
          dir="ltr"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          className="max-w-md"
        />
        <Input
          type="file"
          accept="image/*"
          aria-label={t("adminSettingsUploadFile", { label })}
          disabled={disabled || busy}
          onChange={onFile}
          className="max-w-[240px]"
        />
      </div>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {value ? <img src={value} alt="" className="h-16 rounded border object-contain" /> : null}
    </div>
  );
}

function BrandTab({
  brand,
  set,
  disabled,
}: {
  brand: BrandAssets;
  set: (p: Partial<BrandAssets>) => void;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded border bg-white p-4 dark:bg-white">
          <p className="mb-2 text-xs font-medium text-neutral-500">{t("adminSettingsOnLight")}</p>
          {brand.logo_light_url ? (
            <img
              src={brand.logo_light_url}
              alt={brand.logo_alt_en || t("adminSettingsLogo")}
              className="h-12 object-contain"
            />
          ) : (
            <p className="text-sm text-neutral-400">{t("adminSettingsNoLightLogo")}</p>
          )}
        </div>
        <div className="rounded border bg-neutral-950 p-4">
          <p className="mb-2 text-xs font-medium text-neutral-400">{t("adminSettingsOnDark")}</p>
          {brand.logo_dark_url ? (
            <img
              src={brand.logo_dark_url}
              alt={brand.logo_alt_en || t("adminSettingsLogo")}
              className="h-12 object-contain"
            />
          ) : (
            <p className="text-sm text-neutral-500">{t("adminSettingsNoDarkLogo")}</p>
          )}
        </div>
      </div>
      <BrandUpload
        id="logo_light_url"
        label={t("adminSettingsLogoLightUrl")}
        value={brand.logo_light_url}
        disabled={disabled}
        onChange={(v) => set({ logo_light_url: v })}
      />
      <BrandUpload
        id="logo_dark_url"
        label={t("adminSettingsLogoDarkUrl")}
        value={brand.logo_dark_url}
        disabled={disabled}
        onChange={(v) => set({ logo_dark_url: v })}
      />
      <BrandUpload
        id="favicon_url"
        label={t("adminSettingsFaviconUrl")}
        value={brand.favicon_url}
        disabled={disabled}
        onChange={(v) => set({ favicon_url: v })}
        hint={t("adminSettingsFaviconHint")}
      />
      <BrandUpload
        id="og_default_image_url"
        label={t("adminSettingsOgImageUrl")}
        hint={t("adminSettingsOgHint")}
        value={brand.og_default_image_url}
        disabled={disabled}
        onChange={(v) => set({ og_default_image_url: v })}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="logo_alt_en" label={t("adminSettingsLogoAltEn")} dir="ltr">
          <Input
            id="logo_alt_en"
            dir="ltr"
            value={brand.logo_alt_en}
            disabled={disabled}
            onChange={(e) => set({ logo_alt_en: e.target.value })}
          />
        </FormField>
        <FormField id="logo_alt_ar" label={t("adminSettingsLogoAltAr")} dir="rtl">
          <Input
            id="logo_alt_ar"
            dir="rtl"
            lang="ar"
            value={brand.logo_alt_ar}
            disabled={disabled}
            onChange={(e) => set({ logo_alt_ar: e.target.value })}
          />
        </FormField>
      </div>
    </div>
  );
}

function DefaultsTab({
  defaults,
  set,
  disabled,
}: {
  defaults: SiteDefaults;
  set: (p: Partial<SiteDefaults>) => void;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField id="site_name_en" label={t("adminSettingsSiteNameEn")} dir="ltr">
        <Input
          id="site_name_en"
          dir="ltr"
          value={defaults.site_name_en}
          disabled={disabled}
          onChange={(e) => set({ site_name_en: e.target.value })}
        />
      </FormField>
      <FormField id="site_name_ar" label={t("adminSettingsSiteNameAr")} dir="rtl">
        <Input
          id="site_name_ar"
          dir="rtl"
          lang="ar"
          value={defaults.site_name_ar}
          disabled={disabled}
          onChange={(e) => set({ site_name_ar: e.target.value })}
        />
      </FormField>
      <FormField id="tagline_en" label={t("adminSettingsTaglineEn")} dir="ltr">
        <Input
          id="tagline_en"
          dir="ltr"
          value={defaults.tagline_en}
          disabled={disabled}
          onChange={(e) => set({ tagline_en: e.target.value })}
        />
      </FormField>
      <FormField id="tagline_ar" label={t("adminSettingsTaglineAr")} dir="rtl">
        <Input
          id="tagline_ar"
          dir="rtl"
          lang="ar"
          value={defaults.tagline_ar}
          disabled={disabled}
          onChange={(e) => set({ tagline_ar: e.target.value })}
        />
      </FormField>
      <FormField id="default_locale" label={t("adminSettingsDefaultLocale")} dir="ltr">
        <Select
          value={defaults.default_locale}
          disabled={disabled}
          onValueChange={(v) => set({ default_locale: v })}
        >
          <SelectTrigger id="default_locale" dir="ltr">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="en">{t("adminSettingsLocaleEn")}</SelectItem>
            <SelectItem value="ar">{t("adminSettingsLocaleAr")}</SelectItem>
          </SelectContent>
        </Select>
      </FormField>
      <FormField id="default_theme" label={t("adminSettingsDefaultTheme")} dir="ltr">
        <Select
          value={defaults.default_theme}
          disabled={disabled}
          onValueChange={(v) => set({ default_theme: v })}
        >
          <SelectTrigger id="default_theme" dir="ltr">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="system">{t("system")}</SelectItem>
            <SelectItem value="light">{t("light")}</SelectItem>
            <SelectItem value="dark">{t("dark")}</SelectItem>
          </SelectContent>
        </Select>
      </FormField>
      <FormField
        id="twitter_handle"
        label={t("adminSettingsTwitterHandle")}
        dir="ltr"
        hint={t("adminSettingsTwitterHandleHint")}
      >
        <Input
          id="twitter_handle"
          dir="ltr"
          value={defaults.twitter_handle ?? ""}
          disabled={disabled}
          onChange={(e) => set({ twitter_handle: e.target.value.replace(/^@/, "") })}
          placeholder="rozenx"
        />
      </FormField>
    </div>
  );
}

function MaintenanceTab({
  maintenance,
  set,
  disabled,
}: {
  maintenance: Maintenance;
  set: (p: Partial<Maintenance>) => void;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 rounded border p-4">
        <div>
          <p className="font-medium">{t("adminSettingsMaintenanceMode")}</p>
          <p className="text-sm text-muted-foreground">
            {t("adminSettingsMaintenanceDescription")}
          </p>
        </div>
        <Switch
          checked={maintenance.is_enabled}
          onCheckedChange={(v) => set({ is_enabled: v })}
          disabled={disabled}
          aria-label={t("adminSettingsEnableMaintenance")}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="message_en" label={t("adminSettingsMessageEn")} dir="ltr">
          <Input
            id="message_en"
            dir="ltr"
            value={maintenance.message_en}
            disabled={disabled}
            onChange={(e) => set({ message_en: e.target.value })}
          />
        </FormField>
        <FormField id="message_ar" label={t("adminSettingsMessageAr")} dir="rtl">
          <Input
            id="message_ar"
            dir="rtl"
            lang="ar"
            value={maintenance.message_ar}
            disabled={disabled}
            onChange={(e) => set({ message_ar: e.target.value })}
          />
        </FormField>
      </div>
    </div>
  );
}
