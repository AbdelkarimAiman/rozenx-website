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
  return !admin && maintenance?.is_enabled ? (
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
