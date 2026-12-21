import { useState } from "react";
import { m, useReducedMotion } from "framer-motion";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { usePreferences } from "./provider";
import { cn } from "@/lib/utils";

export type SolutionType = "website" | "dashboard" | "mvp" | "crm" | "automation" | "brand";

const SOLUTIONS: {
  id: SolutionType;
  projectType: string;
  solutionSlug: string;
  en: string;
  ar: string;
  coreEn: string;
  coreAr: string;
  previewBlocksEn: string[];
  previewBlocksAr: string[];
}[] = [
  {
    id: "website",
    projectType: "website",
    solutionSlug: "bilingual-marketing-cms",
    en: "Bilingual Marketing CMS",
    ar: "نظام إدارة محتوى بالعربية والإنجليزية",
    coreEn: "SSR Marketing & SEO",
    coreAr: "موقع تسويقي SSR ومحركات البحث",
    previewBlocksEn: ["Hero & Value Prop", "Dynamic Offerings", "Smart Lead Capture"],
    previewBlocksAr: ["الواجهة الرئيسية", "الخدمات الديناميكية", "نموذج التواصل الذكي"],
  },
  {
    id: "dashboard",
    projectType: "dashboard",
    solutionSlug: "sme-ops-dashboard",
    en: "SME Ops Dashboard",
    ar: "لوحة عمليات الأعمال",
    coreEn: "Realtime Ops & KPIs",
    coreAr: "مؤشرات الأداء والعمليات الفورية",
    previewBlocksEn: ["Live KPI Grid", "Team Activity Feed", "Approval Queue"],
    previewBlocksAr: ["شبكة المؤشرات", "سجل نشاط الفريق", "طابور الاعتمادات"],
  },
  {
    id: "mvp",
    projectType: "mvp",
    solutionSlug: "startup-mvp-blueprint",
    en: "Startup MVP Blueprint",
    ar: "منتج أولي (MVP) للشركات الناشئة",
    coreEn: "Modular MVP Core",
    coreAr: "نواة منتج أولي قابلة للتوسع",
    previewBlocksEn: ["Onboarding Flow", "Core Workspace", "Billing / Plan Gate"],
    previewBlocksAr: ["تدفق التسجيل", "مساحة العمل الأساسية", "بوابة الباقات"],
  },
  {
    id: "crm",
    projectType: "crm",
    solutionSlug: "lead-crm-hub",
    en: "Lead CRM Hub",
    ar: "مركز إدارة العملاء",
    coreEn: "Lead Pipeline & Audit",
    coreAr: "مسار العملاء وسجل التدقيق",
    previewBlocksEn: ["New → Won Stages", "Lead Detail Drawer", "CSV Export"],
    previewBlocksAr: ["مراحل العملاء", "تفاصيل العميل", "تصدير CSV"],
  },
  {
    id: "automation",
    projectType: "automation",
    solutionSlug: "automation-workflow-pack",
    en: "Automation Workflow Pack",
    ar: "حزمة أتمتة العمليات",
    coreEn: "Webhook & Job Engine",
    coreAr: "محرك المهام والربط البرمجي",
    previewBlocksEn: ["Event Trigger", "Routing Rules", "Delivery Log"],
    previewBlocksAr: ["محفّز الحدث", "قواعد التوجيه", "سجل التنفيذ"],
  },
  {
    id: "brand",
    projectType: "brand",
    solutionSlug: "personal-brand-studio",
    en: "Personal Brand Studio",
    ar: "استوديو العلامة الشخصية",
    coreEn: "Editorial Portfolio Hub",
    coreAr: "منصة أعمال ومحتوى تحريري",
    previewBlocksEn: ["Editorial Bio", "Case Highlights", "Booking Intake"],
    previewBlocksAr: ["نبذة تحريرية", "أبرز الأعمال", "حجز الاستشارات"],
  },
];

const TOGGLES = [
  {
    key: "bilingual",
    en: "Bilingual EN/AR & RTL",
    ar: "ثنائي اللغة (AR/EN) ودعم RTL",
    stackEn: "i18n EN/AR + RTL",
    stackAr: "تعدد اللغات EN/AR وRTL",
  },
  {
    key: "ai",
    en: "AI Assistant (for your product)",
    ar: "مساعد ذكي للمنتج",
    stackEn: "Client LLM API",
    stackAr: "واجهة ذكاء اصطناعي للمنتج",
  },
  {
    key: "cms",
    en: "Admin CMS",
    ar: "لوحة تحكم وإدارة محتوى",
    stackEn: "RBAC Admin CMS",
    stackAr: "لوحة إدارة بصلاحيات RBAC",
  },
  {
    key: "automation",
    en: "Automation & WhatsApp",
    ar: "الأتمتة وربط واتساب",
    stackEn: "WhatsApp / Webhook Jobs",
    stackAr: "أتمتة وربط واتساب",
  },
  {
    key: "analytics",
    en: "Analytics",
    ar: "التحليلات ولوحات الأداء",
    stackEn: "Event Analytics",
    stackAr: "تحليلات الأحداث والأداء",
  },
  {
    key: "theme",
    en: "Dark / Light Theme",
    ar: "الوضع الداكن والفاتح",
    stackEn: "Dark/Light Tokens",
    stackAr: "سمات الداكن والفاتح",
  },
] as const;

export type BuilderToggles = Record<(typeof TOGGLES)[number]["key"], boolean>;

export interface BuilderSelection {
  projectType: string;
  solutionInterest: string;
  message: string;
}

export function formatModuleCount(count: number, locale: "en" | "ar"): string {
  if (locale === "en") {
    return count === 1 ? "1 module" : `${count} modules`;
  }
  if (count === 0) return "0 وحدات";
  if (count === 1) return "وحدة واحدة";
  if (count === 2) return "وحدتان";
  if (count <= 10) return `${count} وحدات`;
  return `${count} وحدة`;
}

export function getArchitectureStack(
  solution: SolutionType,
  toggles: BuilderToggles,
  locale: "en" | "ar",
): string[] {
  const sol = SOLUTIONS.find((s) => s.id === solution)!;
  const base = [
    locale === "ar" ? "React + TanStack Start" : "React + TanStack Start",
    locale === "ar" ? "Supabase (Postgres/RLS)" : "Supabase (Postgres/RLS)",
    locale === "ar" ? sol.coreAr : sol.coreEn,
  ];
  const extras = TOGGLES.filter((t) => toggles[t.key]).map((t) =>
    locale === "ar" ? t.stackAr : t.stackEn,
  );
  return [...base, ...extras];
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
  const stackItems = getArchitectureStack(solution, toggles, locale);
  const previewBlocks = locale === "ar" ? sol.previewBlocksAr : sol.previewBlocksEn;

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
    <div id="solution-builder" className="solution-builder min-w-0 scroll-mt-28">
      <div className="grid gap-6 lg:grid-cols-[1fr_1.15fr] lg:items-stretch">
        <div className="builder-controls flex min-w-0 flex-col justify-between rounded-xl border bg-card/60 p-5">
          <div>
            <fieldset className="mb-5">
              <legend className="text-sm font-semibold">
                {locale === "ar" ? "اختر الحل الأساسي" : "Choose core solution"}
              </legend>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {SOLUTIONS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={solution === s.id}
                    onClick={() => setSolution(s.id)}
                    className={cn(
                      "rounded-lg border px-3 py-2.5 text-start text-sm transition",
                      solution === s.id
                        ? "border-primary bg-primary/10 font-medium text-foreground"
                        : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {locale === "ar" ? s.ar : s.en}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset className="space-y-2.5">
              <legend className="text-sm font-semibold">
                {locale === "ar" ? "الوحدات" : "Modules"}
              </legend>
              {TOGGLES.map((item) => (
                <div
                  key={item.key}
                  className="flex scroll-mt-28 items-center justify-between gap-3 rounded-md border bg-background/60 px-3 py-2"
                >
                  <Label
                    htmlFor={`builder-toggle-${item.key}`}
                    className="cursor-pointer text-sm font-normal"
                  >
                    {locale === "ar" ? item.ar : item.en}
                  </Label>
                  <Switch
                    id={`builder-toggle-${item.key}`}
                    checked={toggles[item.key]}
                    onCheckedChange={(v) => setToggles((p) => ({ ...p, [item.key]: v }))}
                  />
                </div>
              ))}
            </fieldset>
          </div>
          <Button className="mt-5 w-full" onClick={handleBuild}>
            {locale === "ar" ? "اطلب هذا التصور" : "Build This"}
          </Button>
        </div>

        <div className="builder-mockup flex min-w-0 flex-col">
          <m.div
            key={solution + activeCount}
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0 : 0.2 }}
            className="flex h-full flex-col justify-between rounded-xl border bg-card p-5 shadow-sm"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
                  <span className="text-sm font-semibold">{locale === "ar" ? sol.ar : sol.en}</span>
                </div>
                <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-[var(--primary-text)]">
                  {formatModuleCount(activeCount, locale)}
                </span>
              </div>

              <div className="mt-4 rounded-lg border bg-background/70 p-3">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <span>
                    {locale === "ar" ? "معاينة البنية التفاعلية" : "Interactive Workspace Preview"}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {toggles.bilingual && (
                      <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[var(--primary-text)]">
                        AR/EN
                      </span>
                    )}
                    {toggles.ai && (
                      <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[var(--primary-text)]">
                        AI
                      </span>
                    )}
                    {toggles.theme && (
                      <span className="rounded bg-muted px-1.5 py-0.5">
                        {locale === "ar" ? "داكن/فاتح" : "Theme"}
                      </span>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {previewBlocks.map((block) => (
                    <div
                      key={block}
                      className="rounded-md border border-border/70 bg-card/80 px-2.5 py-2 text-xs font-medium"
                    >
                      <div className="mb-1.5 h-1.5 w-8 rounded-full bg-primary/40" />
                      {block}
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {TOGGLES.map((item) => (
                  <div
                    key={item.key}
                    className={cn(
                      "rounded-md border px-2.5 py-2 text-xs transition-colors",
                      toggles[item.key]
                        ? "border-primary/40 bg-primary/5 text-foreground"
                        : "border-dashed bg-muted/30 text-muted-foreground",
                    )}
                  >
                    {locale === "ar" ? item.ar : item.en}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 space-y-3 border-t pt-4">
              <div className="rounded-md bg-muted/50 p-3 text-xs">
                <p className="font-semibold">
                  {locale === "ar" ? "المكدس التقني" : "Architecture stack"}
                </p>
                <p className="mt-1 leading-relaxed text-muted-foreground">
                  {stackItems.join(" · ")}
                </p>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">
                  {locale === "ar" ? "النطاق والمدة (توضيحي)" : "Scope & timeline (illustrative)"}
                </span>
                <span className="font-semibold text-[var(--primary-text)]">
                  {Math.round(weeks)} {locale === "ar" ? "أسابيع" : "weeks"}
                </span>
              </div>
            </div>
          </m.div>
        </div>
      </div>
    </div>
  );
}

export default SolutionBuilder;
