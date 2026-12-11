import { useQuery } from "@tanstack/react-query";
import { isSupabaseConfigured } from "@/config/env";
import { fetchSeoMetadata } from "@/services/seo.service";

export function useSeoMetadata() {
  return useQuery({
    queryKey: ["seo_metadata"],
    queryFn: fetchSeoMetadata,
    enabled: isSupabaseConfigured,
    staleTime: 300_000,
  });
}
