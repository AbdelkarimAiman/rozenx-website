import { supabase } from "@/integrations/supabase/client";
import { isSupabaseConfigured } from "@/config/env";

export async function fetchSolutions() {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from("solutions")
    .select("*")
    .eq("is_published", true)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function fetchSolutionBySlug(slug: string) {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from("solutions")
    .select("*")
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();
  if (error) throw error;
  return data ?? null;
}
