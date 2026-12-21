import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { registerAdminI18n } from "@/lib/i18n/admin";

export function AdminI18nBridge({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  registerAdminI18n(i18n);
  return <>{children}</>;
}
