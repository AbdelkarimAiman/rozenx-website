import { supabase } from "@/integrations/supabase/client";
import { isSupabaseConfigured } from "@/config/env";

type SettingsObject = Record<string, unknown>;

function toSettingsObject(data: unknown): SettingsObject {
  if (data && typeof data === "object" && !Array.isArray(data)) {
    return data as SettingsObject;
  }
  return {};
}

export async function fetchSiteSettings() {
  if (!isSupabaseConfigured) return undefined;
  const { data, error } = await supabase.rpc("get_site_settings", {});
  if (error) throw error;
  const obj = toSettingsObject(data);
  return Object.entries(obj).map(([key, value]) => ({ key, value }));
}

export async function fetchSiteSetting(key: string) {
  if (!isSupabaseConfigured) return undefined;
  const { data, error } = await supabase.rpc("get_site_settings", { p_keys: [key] });
  if (error) throw error;
  const obj = toSettingsObject(data);
  return obj[key];
}
