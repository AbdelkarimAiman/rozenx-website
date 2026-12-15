import type { ErrorComponentProps } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { AdminRole } from "@/lib/admin/auth";
import { RoleGate } from "./role-gate";

/**
 * Minimal Batch A placeholder screen (Batch C/D replace the bodies with the
 * real editors/lists). Still goes through RoleGate, so forbidden roles see
 * AccessDenied and zero data hooks fire.
 */
export function PendingScreen({
  titleKey,
  allowed,
}: {
  titleKey: string;
  allowed: readonly AdminRole[];
}) {
  const { t } = useTranslation();
  return (
    <RoleGate allowed={allowed}>
      <div className="space-y-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{t(titleKey)}</h1>
          <p className="text-sm text-muted-foreground">{t("adminScreenPending")}</p>
        </div>
        <Card aria-busy="true">
          <CardHeader>
            <CardTitle className="text-base">{t(titleKey)}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-24 w-full" />
          </CardContent>
        </Card>
      </div>
    </RoleGate>
  );
}

/** Pending fallback while a lazy admin screen chunk loads. */
export function AdminScreenPending() {
  return (
    <div aria-busy="true" className="space-y-4">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

/**
 * Error fallback for a failed lazy screen chunk (never a blank main, spec
 * A3.3): inline panel with the failure named and a Retry that resets the
 * route error boundary.
 */
export function AdminScreenError({ error, reset }: ErrorComponentProps) {
  const { t } = useTranslation();
  return (
    <Card>
      <CardHeader className="flex-row items-center gap-2">
        <TriangleAlert aria-hidden="true" className="size-5 text-destructive" />
        <CardTitle>{t("adminScreenError")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground" role="alert">
          {error instanceof Error ? error.message : String(error)}
        </p>
        <Button variant="outline" onClick={() => reset()}>
          {t("adminRetry")}
        </Button>
      </CardContent>
    </Card>
  );
}
