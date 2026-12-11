import { useQuery } from "@tanstack/react-query";
import { isSupabaseConfigured } from "@/config/env";
import { fetchServices } from "@/services/services.service";

export function useServices() {
  return useQuery({
    queryKey: ["services"],
    queryFn: fetchServices,
    enabled: isSupabaseConfigured,
    staleTime: 300_000,
  });
}
