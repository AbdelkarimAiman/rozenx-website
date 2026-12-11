import { supabase } from "@/integrations/supabase/client";
import { isSupabaseConfigured } from "@/config/env";

export async function fetchSectionsVisibility() {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from("sections_visibility")
    .select("*")
    .order("section_id");
  if (error) throw error;
  return data ?? [];
}
