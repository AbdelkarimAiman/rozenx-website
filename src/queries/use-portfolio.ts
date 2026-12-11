import { useQuery } from "@tanstack/react-query";
import { isSupabaseConfigured } from "@/config/env";
import { fetchPortfolioItems } from "@/services/portfolio.service";

export function usePortfolio() {
  return useQuery({
    queryKey: ["portfolio_items"],
    queryFn: fetchPortfolioItems,
    enabled: isSupabaseConfigured,
    staleTime: 300_000,
  });
}
