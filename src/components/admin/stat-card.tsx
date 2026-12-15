import type { ReactNode } from "react";
import { Lock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  className,
  href,
  children,
  disabledReason,
}: {
  label: string;
  value: string | number;
  hint?: string | undefined;
  className?: string | undefined;
  /** When set (and not disabled), the whole card links here (drill-down). */
  href?: string | undefined;
  /** Optional extra content rendered under the value (e.g. a pill). */
  children?: ReactNode;
  /** When set, the card drills nowhere and explains why (role read-only). */
  disabledReason?: string | undefined;
}) {
  const body = (
    <>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold tabular-nums" dir="ltr">
        {value}
      </p>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {children}
      {disabledReason ? (
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <Lock aria-hidden="true" className="size-3.5 shrink-0" />
          {disabledReason}
        </p>
      ) : null}
    </>
  );

  if (disabledReason) {
    return (
      <Card aria-disabled="true" className={cn("opacity-80", className)}>
        <CardContent className="space-y-1 p-4">{body}</CardContent>
      </Card>
    );
  }

  if (href) {
    return (
      <Card className={cn("transition-colors hover:bg-accent/50", className)}>
        <CardContent className="p-0">
          <a
            href={href}
            className="block min-h-11 space-y-1 rounded-[inherit] p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {body}
          </a>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardContent className="space-y-1 p-4">{body}</CardContent>
    </Card>
  );
}
