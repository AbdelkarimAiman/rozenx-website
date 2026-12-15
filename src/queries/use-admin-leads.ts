import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { isSupabaseConfigured } from "@/config/env";

export interface LeadsFilters {
  /** Single status (legacy) or a multi-select list (spec A6 filter). */
  status?: string | readonly string[];
  projectType?: string;
  from?: string;
  to?: string;
  search?: string;
  cursorCreatedAt?: string;
  cursorId?: string;
  pageSize?: number;
}

export function adminLeadsQueryKey(role: string, filters: LeadsFilters) {
  return ["admin_leads", role, filters] as const;
}

/**
 * Strip PostgREST `.or()` grammar characters from staff search text before
 * interpolation — mirrors the server sanitization in
 * csv-export-leads.server.ts (`/[%_,()"]/g`) so a crafted term cannot break
 * out of the ilike clauses.
 */
export function sanitizeLeadsSearch(search: string): string {
  return search.trim().replace(/[%_,()"]/g, "");
}

export function useAdminLeads(role: string, filters: LeadsFilters, enabled = true) {
  return useQuery({
    queryKey: adminLeadsQueryKey(role, filters),
    queryFn: async () => {
      const size = filters.pageSize ?? 25;
      let q = supabase
        .from("inquiries")
        .select("*")
        .order("created_at", { ascending: false })
        .order("id")
        .limit(size);
      if (filters.status) {
        const statuses = Array.isArray(filters.status) ? filters.status : [filters.status];
        if (statuses.length) q = q.in("status", statuses as never[]);
      }
      if (filters.projectType) q = q.eq("project_type", filters.projectType);
      if (filters.from) q = q.gte("created_at", filters.from);
      if (filters.to) q = q.lte("created_at", filters.to);
      const search = filters.search ? sanitizeLeadsSearch(filters.search) : "";
      if (search) {
        const s = `%${search}%`;
        q = q.or(`full_name.ilike.${s},email.ilike.${s},message.ilike.${s},company.ilike.${s}`);
      }
      if (filters.cursorCreatedAt && filters.cursorId) {
        q = q.or(
          `created_at.lt.${filters.cursorCreatedAt},and(created_at.eq.${filters.cursorCreatedAt},id.lt.${filters.cursorId})`,
        );
      }
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
    enabled: enabled && isSupabaseConfigured,
    staleTime: 30_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
}

export function useAdminLead(role: string, id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ["admin_lead", role, id] as const,
    queryFn: async () => {
      const { data, error } = await supabase.from("inquiries").select("*").eq("id", id!).single();
      if (error) throw error;
      return data;
    },
    enabled: enabled && !!id && isSupabaseConfigured,
    staleTime: 30_000,
  });
}
