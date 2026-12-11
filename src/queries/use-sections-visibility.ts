import { useQuery } from "@tanstack/react-query";
import { isSupabaseConfigured } from "@/config/env";
import { fetchSectionsVisibility } from "@/services/sections.service";

export function useSectionsVisibility() {
  return useQuery({
    queryKey: ["sections_visibility"],
    queryFn: fetchSectionsVisibility,
    enabled: isSupabaseConfigured,
    staleTime: 300_000,
  });
}
