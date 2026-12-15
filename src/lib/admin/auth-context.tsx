import { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { QueryClientContext } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import {
  AdminAuthContext,
  fetchOwnProfile,
  type AdminAuthState,
  type AdminProfile,
  type AdminRole,
} from "./auth";

/**
 * Resolves the browser session (existing Supabase client: persistSession +
 * autoRefreshToken) into { session, profile, role, status }.
 *
 * Locked SSR behaviour (ENG-W3-01 §1.2): the browser session lives in
 * brokered storage invisible to SSR, so the initial render is always
 * `loading` (skeleton) and resolution happens in effects on the client.
 * No redirect is ever attempted during SSR — that is what prevents
 * refresh loops on /admin/*.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AdminAuthState["status"]>("loading");
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [role, setRole] = useState<AdminRole | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  // Guards against stale async resolutions after sign-out/unmount.
  const mountedRef = useRef(true);
  // User id whose profile resolution is current (dedupes listener re-fires).
  const currentUserRef = useRef<string | null>(null);
  // Manual sign-outs must not surface the "session expired" notice.
  const manualSignOutRef = useRef(false);
  // Whether we have ever held a session (for expired-notice detection).
  const hadSessionRef = useRef(false);

  // SEC-W3-02 (F2): cached rows must not outlive sign-out. Read the query
  // client via context (optional — provider may be absent in isolated
  // renders) into a ref so the once-registered auth listener can clear the
  // cache on SIGNED_OUT without re-subscribing.
  const queryClient = useContext(QueryClientContext);
  const queryClientRef = useRef(queryClient);
  queryClientRef.current = queryClient;
  const clearQueryCache = useCallback(() => {
    queryClientRef.current?.clear();
  }, []);

  const applyAnon = useCallback((expired: boolean) => {
    if (!mountedRef.current) return;
    currentUserRef.current = null;
    setSession(null);
    setProfile(null);
    setRole(null);
    setStatus("anon");
    if (expired) setSessionExpired(true);
  }, []);

  const resolveForSession = useCallback(
    async (nextSession: Session | null) => {
      if (!nextSession?.user) {
        applyAnon(false);
        return;
      }
      hadSessionRef.current = true;
      const userId = nextSession.user.id;
      if (currentUserRef.current === userId) return;
      currentUserRef.current = userId;
      setSession(nextSession);
      const { profile: own, error } = await fetchOwnProfile(supabase, userId);
      // Ignore stale resolutions (signed out or user switched meanwhile).
      if (!mountedRef.current || currentUserRef.current !== userId) return;
      if (error) {
        setProfile(null);
        setRole(null);
        setStatus("error");
        return;
      }
      if (own && own.is_active) {
        setProfile(own);
        setRole(own.role);
        setSessionExpired(false);
        setStatus("authed");
      } else {
        // No readable profile (suspended or missing under RLS own-read).
        setProfile(null);
        setRole(null);
        setStatus("suspended");
      }
    },
    [applyAnon],
  );

  const refresh = useCallback(async () => {
    if (typeof window === "undefined") return;
    setStatus("loading");
    currentUserRef.current = null;
    const { data, error } = await supabase.auth.getSession();
    if (!mountedRef.current) return;
    if (error || !data.session) {
      applyAnon(false);
      return;
    }
    await resolveForSession(data.session);
  }, [applyAnon, resolveForSession]);

  const signOut = useCallback(async () => {
    manualSignOutRef.current = true;
    currentUserRef.current = null;
    hadSessionRef.current = false;
    // Strip all cached admin rows before tearing down local auth state.
    clearQueryCache();
    try {
      await supabase.auth.signOut();
    } catch {
      // Local state is cleared below regardless of network outcome.
    }
    if (!mountedRef.current) return;
    setSession(null);
    setProfile(null);
    setRole(null);
    setSessionExpired(false);
    setStatus("anon");
  }, [clearQueryCache]);

  useEffect(() => {
    mountedRef.current = true;
    let cancelled = false;

    void (async () => {
      const { data, error } = await supabase.auth.getSession();
      if (cancelled || !mountedRef.current) return;
      if (error || !data.session) {
        applyAnon(false);
        return;
      }
      await resolveForSession(data.session);
    })();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (cancelled || !mountedRef.current) return;
      // supabase-js surfaces refresh-token failure as SIGNED_OUT with a null
      // session; when we previously held a session that is the expired case.
      if (event === "SIGNED_OUT") {
        const expired = hadSessionRef.current && !manualSignOutRef.current;
        hadSessionRef.current = false;
        manualSignOutRef.current = false;
        // Expiry path (refresh-token failure) must also purge the cache.
        clearQueryCache();
        applyAnon(expired);
        return;
      }
      if (nextSession) {
        void resolveForSession(nextSession);
      } else {
        applyAnon(false);
      }
    });

    return () => {
      cancelled = true;
      mountedRef.current = false;
      subscription.unsubscribe();
    };
    // The listener is registered once; resolutions are deduped by
    // currentUserRef and stale results are dropped, so the stable
    // resolveForSession identity is safe to capture here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AdminAuthContext.Provider
      value={{ status, session, profile, role, sessionExpired, refresh, signOut }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}
