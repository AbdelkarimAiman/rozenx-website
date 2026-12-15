import { supabase } from "@/integrations/supabase/client";
import { isSupabaseConfigured } from "@/config/env";

export type SettingsKey = "contact_channels" | "brand_assets" | "site_defaults" | "maintenance";

export interface ContactChannels {
  official_email: string;
  whatsapp_number: string | null;
  whatsapp_url: string | null;
  linkedin_url: string | null;
  x_url: string | null;
  calendly_url: string | null;
  show_official_email: boolean;
  show_whatsapp: boolean;
  show_linkedin: boolean;
  show_x: boolean;
  show_calendly: boolean;
}

export interface BrandAssets {
  logo_light_url: string;
  logo_dark_url: string;
  favicon_url: string;
  og_default_image_url: string;
  logo_alt_en: string;
  logo_alt_ar: string;
}

export interface SiteDefaults {
  site_name_en: string;
  site_name_ar: string;
  tagline_en: string;
  tagline_ar: string;
  default_locale: string;
  default_theme: string;
  twitter_handle: string | null;
}

export interface Maintenance {
  is_enabled: boolean;
  message_en: string;
  message_ar: string;
}

export const SETTINGS_KEYS: SettingsKey[] = [
  "contact_channels",
  "brand_assets",
  "site_defaults",
  "maintenance",
];

const DEFAULTS: Record<SettingsKey, unknown> = {
  contact_channels: {
    official_email: "",
    whatsapp_number: "",
    whatsapp_url: "",
    linkedin_url: "",
    x_url: "",
    calendly_url: "",
    show_official_email: false,
    show_whatsapp: false,
    show_linkedin: false,
    show_x: false,
    show_calendly: false,
  } satisfies ContactChannels,
  brand_assets: {
    logo_light_url: "",
    logo_dark_url: "",
    favicon_url: "",
    og_default_image_url: "",
    logo_alt_en: "RoZenX",
    logo_alt_ar: "روزنكس",
  } satisfies BrandAssets,
  site_defaults: {
    site_name_en: "RoZenX",
    site_name_ar: "روزنكس",
    tagline_en: "",
    tagline_ar: "",
    default_locale: "en",
    default_theme: "system",
    twitter_handle: "",
  } satisfies SiteDefaults,
  maintenance: {
    is_enabled: false,
    message_en: "We'll be back soon.",
    message_ar: "سنعود قريباً.",
  } satisfies Maintenance,
};

function toObject(data: unknown): Record<string, unknown> {
  if (data && typeof data === "object" && !Array.isArray(data)) {
    return data as Record<string, unknown>;
  }
  return {};
}

/** Derive the canonical wa.me URL from a raw phone number (digits only). */
export function deriveWhatsappUrl(number: string): string {
  const digits = number.replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}` : "";
}

export async function fetchAllSettings(): Promise<Record<SettingsKey, unknown>> {
  const out = { ...DEFAULTS } as Record<SettingsKey, unknown>;
  if (!isSupabaseConfigured) return out;
  const { data, error } = await supabase.rpc("get_site_settings", { p_keys: [...SETTINGS_KEYS] });
  if (error) throw error;
  const obj = toObject(data);
  for (const key of SETTINGS_KEYS) {
    const v = obj[key];
    if (v && typeof v === "object" && !Array.isArray(v)) {
      out[key] = { ...(DEFAULTS[key] as object), ...(v as object) };
    }
  }
  return out;
}

/**
 * Persist one settings key via the update_site_settings RPC ONLY
 * (direct UPDATE on site_settings is revoked for authenticated).
 * The RPC stamps updated_by from auth.uid() server-side and audits.
 * Non-public rows (maintenance) are never returned to anon by the
 * get_site_settings RPC (server-side p_public filtering).
 */
export async function saveSettings(key: SettingsKey, value: unknown): Promise<void> {
  if (!isSupabaseConfigured) throw new Error("Supabase is not configured");
  const { error } = await supabase.rpc("update_site_settings", {
    p_key: key,
    p_value: value as never,
  });
  if (error) throw error;
}

/**
 * Raster-image MIME allowlist for brand-asset uploads (REBEL blocker 4 / FM-W3-07).
 * SVG is deliberately absent: a scripted SVG in the public media bucket executes in origin
 * on direct navigation (stored XSS). The media bucket's allowed_mime_types is the DB-side
 * control (migration 00000000000002); this check is client-side defence-in-depth.
 */
export const BRAND_ASSET_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/avif",
] as const;

/** True when the file's MIME type is an allowed raster brand-asset image. */
export function isAllowedBrandAssetMime(mimeType: string): boolean {
  return (BRAND_ASSET_MIME_TYPES as readonly string[]).includes(mimeType);
}

/** Upload a brand asset to the public media bucket and return its public URL. */
export async function uploadBrandAsset(file: File, folder: string): Promise<string> {
  if (!isAllowedBrandAssetMime(file.type))
    throw new Error(`Unsupported brand asset type: ${file.type || "unknown"}`);
  const ext = file.name.split(".").pop()?.toLowerCase();
  const path = `${folder}/${crypto.randomUUID()}${ext ? `.${ext}` : ""}`;
  const { error } = await supabase.storage.from("media").upload(path, file, {
    cacheControl: "3600",
    upsert: false,
  });
  if (error) throw error;
  const { data } = supabase.storage.from("media").getPublicUrl(path);
  return data.publicUrl;
}
