import { supabase } from "@/integrations/supabase/client";
import { isSupabaseConfigured } from "@/config/env";

export async function fetchNavLinks(location: "header" | "footer") {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from("nav_links")
    .select("*")
    .eq("location", location)
    .eq("is_visible", true)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return data ?? [];
}
