import { useState } from "react";
import { m, useReducedMotion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { usePreferences } from "./provider";
import { cn } from "@/lib/utils";

type SolutionType = "website" | "dashboard" | "mvp" | "crm" | "automation" | "brand";

const SOLUTIONS: {
  id: SolutionType;
  projectType: string;
  solutionSlug: string;
  en: string;
  ar: string;
}[] = [
  {
    id: "website",
    projectType: "website",
    solutionSlug: "bilingual-marketing-cms",
    en: "Bilingual Marketing CMS",
    ar: "نظام إدارة محتوى بالعربية والإنجليزية",
  },
  {
    id: "dashboard",
    projectType: "dashboard",
    solutionSlug: "sme-ops-dashboard",
    en: "SME Ops Dashboard",
    ar: "لوحة عمليات الأعمال",
  },
  {
    id: "mvp",
    projectType: "mvp",
    solutionSlug: "startup-mvp-blueprint",
    en: "Startup MVP Blueprint",
    ar: "منتج أولي (MVP) للشركات الناشئة",
  },
  {
    id: "crm",
    projectType: "crm",
    solutionSlug: "lead-crm-hub",
    en: "Lead CRM Hub",
    ar: "مركز إدارة العملاء",
  },
  {
    id: "automation",
    projectType: "automation",
    solutionSlug: "automation-workflow-pack",
    en: "Automation Workflow Pack",
    ar: "حزمة أتمتة العمليات",
  },
  {
    id: "brand",
    projectType: "brand",
    solutionSlug: "personal-brand-studio",
    en: "Personal Brand Studio",
    ar: "استوديو العلامة الشخصية",
  },
];

const TOGGLES = [
  { key: "bilingual", en: "Bilingual EN/AR & RTL", ar: "ثنائي اللغة (AR/EN) ودعم RTL" },
  { key: "ai", en: "AI Assistant", ar: "مساعد ذكي للمنتج" },
  { key: "cms", en: "Admin CMS", ar: "لوحة تحكم وإدارة محتوى" },
  { key: "automation", en: "Automation & WhatsApp", ar: "الأتمتة وربط واتساب" },
  { key: "analytics", en: "Analytics", ar: "التحليلات ولوحات الأداء" },
  { key: "theme", en: "Dark / Light Theme", ar: "الوضع الداكن والفاتح" },
] as const;

export type BuilderToggles = Record<(typeof TOGGLES)[number]["key"], boolean>;

export interface BuilderSelection {
  projectType: string;
  solutionInterest: string;
  message: string;
}

export function buildSummary(
  locale: "en" | "ar",
  solution: SolutionType,
  toggles: BuilderToggles,
): string {
  const sol = SOLUTIONS.find((s) => s.id === solution)!;
  const active = TOGGLES.filter((t) => toggles[t.key]).map((t) => (locale === "ar" ? t.ar : t.en));
  const lines =
    locale === "ar"
      ? [
          `التصور: ${sol.ar}`,
          `الوحدات المفعلة: ${active.length ? active.join("، ") : "لا يوجد"}`,
          "ملاحظة: هذا تصور توضيحي — التكلفة والمدة النهائية بعد مراجعة المتطلبات.",
        ]
      : [
          `Concept: ${sol.en}`,
          `Enabled modules: ${active.length ? active.join(", ") : "none"}`,
          "Note: Illustrative scope — final cost and timeline confirmed after requirements review.",
        ];
  return lines.join("\n");
}

export function SolutionBuilder({ onBuild }: { onBuild?: (s: BuilderSelection) => void }) {
  const { locale } = usePreferences();
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const [solution, setSolution] = useState<SolutionType>("website");
  const [toggles, setToggles] = useState<BuilderToggles>({
    bilingual: true,
    ai: false,
    cms: true,
    automation: false,
    analytics: true,
    theme: true,
  });

  const sol = SOLUTIONS.find((s) => s.id === solution)!;
  const activeCount = Object.values(toggles).filter(Boolean).length;
  const weeks = 4 + activeCount * 1.5 + (solution === "mvp" ? 2 : 0);
  const summary = buildSummary(locale, solution, toggles);

  function handleBuild() {
    onBuild?.({
      projectType: sol.projectType,
      solutionInterest: sol.solutionSlug,
      message: summary,
    });
    const contact = document.getElementById("contact");
    if (contact) {
      contact.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    }
    setTimeout(() => {
      const nameInput = document.getElementById("contact-full_name") as HTMLInputElement | null;
      nameInput?.focus();
    }, 400);
  }

  return (
    <div className="solution-builder">
      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="builder-controls">
          <div className="mb-4">
            <Label className="text-sm font-semibold">
              {locale === "ar" ? "اختر الحل الأساسي" : "Choose core solution"}
            </Label>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {SOLUTIONS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSolution(s.id)}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-start text-sm transition",
                    solution === s.id
                      ? "border-primary bg-primary/10"
                      : "border-border hover:bg-muted",
                  )}
                >
                  {locale === "ar" ? s.ar : s.en}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-3">
            <Label className="text-sm font-semibold">
              {locale === "ar" ? "الوحدات" : "Modules"}
            </Label>
            {TOGGLES.map((t) => (
              <div
                key={t.key}
                className="flex items-center justify-between rounded-md border px-3 py-2"
              >
                <span className="text-sm">{locale === "ar" ? t.ar : t.en}</span>
                <Switch
                  checked={toggles[t.key]}
                  onCheckedChange={(v) => setToggles((p) => ({ ...p, [t.key]: v }))}
                  aria-label={locale === "ar" ? t.ar : t.en}
                />
              </div>
            ))}
          </div>
          <Button className="mt-5 w-full" onClick={handleBuild}>
            {locale === "ar" ? "اطلب هذا التصور" : "Build This"}
          </Button>
        </div>
        <div className="builder-mockup">
          <m.div
            key={solution + activeCount}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0 : 0.25 }}
            className="rounded-xl border bg-card p-4 shadow-sm"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold">{locale === "ar" ? sol.ar : sol.en}</span>
              <span className="text-xs text-muted-foreground">
                {activeCount} {locale === "ar" ? "وحدة" : "modules"}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {TOGGLES.map((t) => (
                <div
                  key={t.key}
                  className={cn(
                    "rounded-md border p-2 text-xs",
                    toggles[t.key] ? "border-primary/40 bg-primary/5" : "opacity-40",
                  )}
                >
                  {locale === "ar" ? t.ar : t.en}
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-md bg-muted/50 p-3 text-xs">
              <p className="font-semibold">
                {locale === "ar" ? "المكدس التقني" : "Architecture stack"}
              </p>
              <p className="mt-1 text-muted-foreground">
                {locale === "ar"
                  ? "React + TanStack Start · Supabase (Postgres/RLS) · Edge Functions · Turnstile"
                  : "React + TanStack Start · Supabase (Postgres/RLS) · Edge Functions · Turnstile"}
              </p>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs">
              <span className="font-semibold">
                {locale === "ar" ? "النطاق والمدة (توضيحي)" : "Scope & timeline (illustrative)"}
              </span>
              <span>
                {Math.round(weeks)} {locale === "ar" ? "أسابيع" : "weeks"}
              </span>
            </div>
          </m.div>
        </div>
      </div>
    </div>
  );
}

export default SolutionBuilder;
