import { useQuery } from "@tanstack/react-query";
import { isSupabaseConfigured } from "@/config/env";
import { fetchNavLinks } from "@/services/nav.service";

export function useNavLinks(location: "header" | "footer") {
  return useQuery({
    queryKey: ["nav_links", location],
    queryFn: () => fetchNavLinks(location),
    enabled: isSupabaseConfigured,
    staleTime: 300_000,
  });
}
