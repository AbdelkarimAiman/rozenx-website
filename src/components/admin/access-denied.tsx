import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { roleLabelKey, roleLanding, type AdminRole } from "@/lib/admin/auth";

/**
 * Full-main panel shown when an authenticated user lacks the role a route
 * requires (spec A3.1): lock icon, the signed-in role and the required
 * role(s) are named in text (never color-only), and the button returns to
 * the user's own role home. The denied URL is never echoed as a post-login
 * target. Rendering this panel replaces the screen entirely, so no data
 * hooks underneath ever fire (zero data fetch for forbidden roles).
 */
export function AccessDenied({
  signedInRole,
  required,
}: {
  signedInRole: AdminRole | null;
  required: readonly AdminRole[];
}) {
  const { t } = useTranslation();
  const requiredLabel = required.map((r) => t(roleLabelKey(r))).join(" / ");
  return (
    <div className="flex min-h-[50vh] items-center justify-center p-4">
      <Card className="w-full max-w-md text-center">
        <CardHeader className="items-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-muted">
            <Lock aria-hidden="true" className="size-6 text-muted-foreground" />
          </span>
          <CardTitle className="mt-2 text-lg">{t("adminAccessDeniedTitle")}</CardTitle>
          <CardDescription>
            {t("adminAccessDeniedSignedIn", { role: t(roleLabelKey(signedInRole)) })}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {t("adminAccessDeniedRequired", { roles: requiredLabel })}
          </p>
          <Button asChild className="w-full">
            <Link to={roleLanding(signedInRole)}>{t("adminAccessDeniedHome")}</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
