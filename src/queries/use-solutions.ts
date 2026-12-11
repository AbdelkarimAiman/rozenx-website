import { useQuery } from "@tanstack/react-query";
import { isSupabaseConfigured } from "@/config/env";
import { fetchSolutions } from "@/services/solutions.service";

export function useSolutions() {
  return useQuery({
    queryKey: ["solutions"],
    queryFn: fetchSolutions,
    enabled: isSupabaseConfigured,
    staleTime: 300_000,
  });
}
