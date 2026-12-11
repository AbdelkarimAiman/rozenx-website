import { supabase } from "@/integrations/supabase/client";
import { isSupabaseConfigured } from "@/config/env";

export async function fetchPortfolioItems() {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from("portfolio_items")
    .select("*")
    .eq("is_published", true)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return data ?? [];
}
