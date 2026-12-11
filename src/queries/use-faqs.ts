import { useQuery } from "@tanstack/react-query";
import { isSupabaseConfigured } from "@/config/env";
import { fetchFaqs } from "@/services/faqs.service";

export function useFaqs() {
  return useQuery({
    queryKey: ["faqs"],
    queryFn: fetchFaqs,
    enabled: isSupabaseConfigured,
    staleTime: 300_000,
  });
}
