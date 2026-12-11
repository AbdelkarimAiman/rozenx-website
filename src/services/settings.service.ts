import { supabase } from "@/integrations/supabase/client";
import { isSupabaseConfigured } from "@/config/env";

export async function fetchSiteSettings() {
  if (!isSupabaseConfigured) return undefined;
  const { data, error } = await supabase.rpc("get_site_settings", {});
  if (error) throw error;
  return (data ?? []) as { key: string; value: unknown }[];
}

export async function fetchSiteSetting(key: string) {
  if (!isSupabaseConfigured) return undefined;
  const { data, error } = await supabase.rpc("get_site_settings", { p_keys: [key] });
  if (error) throw error;
  const rows = (data ?? []) as { key: string; value: unknown }[];
  return rows.find((r) => r.key === key)?.value;
}
