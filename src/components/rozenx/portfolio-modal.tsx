import { ArrowUpRight, Check } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { usePreferences } from "./provider";
import { buildPortfolioHandoffMessage, resolvePortfolioDetails } from "@/lib/portfolio-showcase";

export interface PortfolioHandoffPayload {
  projectType: string;
  solutionInterest: string;
  message: string;
}

export function PortfolioDetailModal({
  item,
  open,
  onOpenChange,
  onRequestSimilar,
}: {
  item: Record<string, unknown> | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRequestSimilar: (payload: PortfolioHandoffPayload) => void;
}) {
  const { locale } = usePreferences();
  const details = item ? resolvePortfolioDetails(item, locale) : null;

  const handleRequest = () => {
    if (!details) return;
    onRequestSimilar({
      projectType: details.projectType,
      solutionInterest: details.solutionInterest,
      message: buildPortfolioHandoffMessage(details, locale),
    });
    onOpenChange(false);
    requestAnimationFrame(() => {
      const target = document.getElementById("contact");
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      const nameInput = document.getElementById("contact-full_name");
      if (nameInput instanceof HTMLElement) {
        nameInput.focus({ preventScroll: true });
      }
    });
  };

  return (
    <Dialog open={open && Boolean(details)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] max-w-2xl overflow-y-auto p-0 sm:rounded-xl">
        {details && (
          <div className="flex flex-col">
            {details.coverUrl ? (
              <div className="border-b bg-muted/30 p-4 sm:p-5">
                <img
                  src={details.coverUrl}
                  width={800}
                  height={450}
                  alt={details.title}
                  className="aspect-video w-full rounded-lg border border-border/60 object-cover"
                />
              </div>
            ) : null}
            <div className="space-y-5 p-6">
              <DialogHeader className="space-y-2 text-start sm:text-start">
                {details.client ? (
                  <p className="inline-flex w-fit items-center rounded-full border border-primary/25 bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
                    {details.client}
                  </p>
                ) : null}
                <DialogTitle className="text-xl font-semibold leading-snug sm:text-2xl">
                  {details.title}
                </DialogTitle>
                <DialogDescription className="sr-only">{details.summary}</DialogDescription>
              </DialogHeader>

              {details.problem ? (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {locale === "ar" ? "التحدي" : "Challenge"}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{details.problem}</p>
                </div>
              ) : null}

              {details.solution ? (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {locale === "ar" ? "الحل" : "Solution"}
                  </h3>
                  <p className="text-sm leading-relaxed text-foreground/90">{details.solution}</p>
                </div>
              ) : null}

              {details.capabilities.length > 0 ? (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {locale === "ar" ? "أبرز المزايا" : "Key capabilities"}
                  </h3>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {details.capabilities.map((cap) => (
                      <li
                        key={cap}
                        className="flex items-start gap-2 text-sm text-muted-foreground"
                      >
                        <Check
                          className="mt-0.5 size-4 shrink-0 text-[var(--primary-text)]"
                          aria-hidden="true"
                        />
                        <span>{cap}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {details.tags.length > 0 ? (
                <div className="flex flex-wrap gap-2 pt-1">
                  {details.tags.map((tag) => (
                    <span key={tag} className="highlight-tag">
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-5">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  {locale === "ar" ? "إغلاق" : "Close"}
                </Button>
                <Button type="button" onClick={handleRequest}>
                  {locale === "ar" ? "اطلب مشروعاً مشابهاً" : "Request a similar project"}
                  <ArrowUpRight className="rtl:rotate-180" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
