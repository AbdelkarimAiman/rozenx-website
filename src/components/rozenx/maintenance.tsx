import { usePreferences } from "./provider";
import { siteSettings, localizedField } from "@/lib/site-content";
import { useSiteSettings } from "@/queries/use-site-settings";
export function PublicGuard({ children, admin }: { children: React.ReactNode; admin: boolean }) {
  const { locale } = usePreferences();
  const live = useSiteSettings("maintenance");
  const maintenance = (live.data ?? siteSettings.maintenance) as {
    is_enabled?: boolean;
    message_en?: string;
    message_ar?: string;
  };
  const isMaintenance = maintenance?.is_enabled ?? false;
  // Fail-closed for public: an anon settings-query failure (live.error without data)
  // must not silently render public children as "not maintenance". Treat a failed
  // check as maintenance ON for public routes only. /admin/* is never wrapped here,
  // so login stays reachable even when maintenance is on.
  const blocked = !admin && (isMaintenance || (live.error && !live.data));
  return blocked ? (
    <main
      id="main"
      tabIndex={-1}
      className="site-container flex min-h-[65vh] items-center justify-center"
    >
      <h1 className="section-title">{localizedField(maintenance, "message", locale)}</h1>
    </main>
  ) : (
    <>{children}</>
  );
}
