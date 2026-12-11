import { supabase } from "@/integrations/supabase/client";
import { isSupabaseConfigured } from "@/config/env";

export async function fetchSeoMetadata() {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase.from("seo_metadata").select("*");
  if (error) throw error;
  return data ?? [];
}

export async function fetchSeoRow(pageKey: string) {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from("seo_metadata")
    .select("*")
    .eq("page_key", pageKey)
    .maybeSingle();
  if (error) throw error;
  return data ?? null;
}
