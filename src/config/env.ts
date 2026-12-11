import type { Locale } from "@/lib/preferences";

const importMetaEnv = import.meta.env as Record<string, string | undefined>;

const SUPABASE_URL = importMetaEnv["VITE_SUPABASE_URL"] ?? "";
const SUPABASE_ANON_KEY =
  importMetaEnv["VITE_SUPABASE_ANON_KEY"] ?? importMetaEnv["VITE_SUPABASE_PUBLISHABLE_KEY"] ?? "";
const TURNSTILE_SITE_KEY = importMetaEnv["VITE_TURNSTILE_SITE_KEY"] ?? "";

export const env = {
  supabaseUrl: SUPABASE_URL,
  supabaseAnonKey: SUPABASE_ANON_KEY,
  turnstileSiteKey: TURNSTILE_SITE_KEY,
};

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

// Re-export localizedField for convenience without duplicating logic.
export { localizedField } from "@/lib/site-content";
export type { Locale };
