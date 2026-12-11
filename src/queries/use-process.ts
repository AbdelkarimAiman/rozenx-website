import { useQuery } from "@tanstack/react-query";
import { isSupabaseConfigured } from "@/config/env";
import { fetchProcessSteps } from "@/services/process.service";

export function useProcessSteps() {
  return useQuery({
    queryKey: ["process_steps"],
    queryFn: fetchProcessSteps,
    enabled: isSupabaseConfigured,
    staleTime: 300_000,
  });
}
