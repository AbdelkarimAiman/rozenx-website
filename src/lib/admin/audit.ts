import { supabase } from "@/integrations/supabase/client";

export interface AuditRow {
  id: string;
  action: string;
  actor_email: string | null;
  target_table: string | null;
  target_id: string | null;
  diff: unknown;
  created_at: string;
}

export interface AuditPage {
  rows: AuditRow[];
  hasMore: boolean;
  nextCursor: { created_at: string; id: string } | null;
}

const PAGE_SIZE = 50;

type RawAuditRow = {
  id: string;
  action: string;
  target_table: string | null;
  target_id: string | null;
  diff: unknown;
  created_at: string;
  actor: Array<{ email: string | null }> | null;
};

/** Resolve profile ids whose email contains `search` (used for the actor filter). */
async function actorIdsByEmail(search: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id")
    .ilike("email", `%${search}%`);
  if (error || !data) return [];
  return data.map((p) => p.id);
}

/** Keyset page on (created_at desc, id desc). When a cursor is present we run
 *  two narrow queries — rows strictly older than the cursor, plus rows tied on
 *  `created_at` with a smaller `id` — and merge client-side, so ties on
 *  `created_at` are handled exactly without a fragile or-filter. */
export async function fetchAuditPage({
  pageSize = PAGE_SIZE,
  cursor,
  actorSearch,
  action,
  targetTable,
  targetPattern,
  from,
  to,
}: {
  pageSize?: number;
  cursor?: { created_at: string; id: string } | null;
  actorSearch?: string | undefined;
  action?: string | null;
  targetTable?: string | null;
  targetPattern?: string | null;
  from?: string | null;
  to?: string | null;
}): Promise<AuditPage> {
  const actorIds = actorSearch ? await actorIdsByEmail(actorSearch) : null;

  const base = () => {
    let q = supabase
      .from("audit_logs")
      .select("*, actor:profiles!actor_id(email)")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(pageSize + 1);
    if (action) q = q.eq("action", action);
    if (targetPattern) q = q.ilike("target_table", targetPattern);
    else if (targetTable) q = q.eq("target_table", targetTable);
    if (from) q = q.gte("created_at", `${from}T00:00:00.000Z`);
    if (to) q = q.lte("created_at", `${to}T23:59:59.999Z`);
    if (actorIds !== null)
      q = actorIds.length ? q.in("actor_id", actorIds) : q.eq("id", "__no_match__");
    return q;
  };

  let raw: RawAuditRow[] = [];
  if (!cursor) {
    const { data } = await base();
    raw = (data ?? []) as RawAuditRow[];
  } else {
    const [older, tie] = await Promise.all([
      base().lt("created_at", cursor.created_at),
      base().eq("created_at", cursor.created_at).lt("id", cursor.id),
    ]);
    raw = [...((tie.data ?? []) as RawAuditRow[]), ...((older.data ?? []) as RawAuditRow[])];
    raw.sort((a, b) => {
      if (a.created_at !== b.created_at) return a.created_at < b.created_at ? 1 : -1;
      return a.id < b.id ? 1 : -1;
    });
  }

  const rows: AuditRow[] = raw.slice(0, pageSize).map((r) => ({
    id: r.id,
    action: r.action,
    actor_email: r.actor?.[0]?.email ?? null,
    target_table: r.target_table,
    target_id: r.target_id,
    diff: r.diff,
    created_at: r.created_at,
  }));

  const last = rows[rows.length - 1];
  return {
    rows,
    hasMore: raw.length > pageSize,
    nextCursor: last ? { created_at: last.created_at, id: last.id } : null,
  };
}
