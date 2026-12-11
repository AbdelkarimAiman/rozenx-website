import { useQuery } from "@tanstack/react-query";
import { isSupabaseConfigured } from "@/config/env";
import { fetchSiteSetting } from "@/services/settings.service";

export function useSiteSettings(key: string) {
  return useQuery({
    queryKey: ["site_settings", key],
    queryFn: () => fetchSiteSetting(key),
    enabled: isSupabaseConfigured,
    staleTime: 300_000,
  });
}
