import type { ReactNode } from "react";
import { usePreferences } from "./provider";
import { siteSettings, localizedField } from "@/lib/site-content";
export function PublicGuard({ children, admin }: { children: ReactNode; admin: boolean }) {
  const { locale } = usePreferences();
  return !admin && siteSettings.maintenance.is_enabled ? (
    <main
      id="main"
      tabIndex={-1}
      className="site-container flex min-h-[65vh] items-center justify-center"
    >
      <h1 className="section-title">
        {localizedField(siteSettings.maintenance, "message", locale)}
      </h1>
    </main>
  ) : (
    children
  );
}
