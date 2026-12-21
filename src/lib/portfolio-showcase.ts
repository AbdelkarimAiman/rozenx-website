import type { Locale } from "./preferences";
import { localizedField } from "./site-content";

const TAG_AR_MAP: Record<string, string> = {
  dashboard: "لوحة تحكم",
  rbac: "صلاحيات RBAC",
  bilingual: "ثنائي اللغة",
  "audit log": "سجل تدقيق",
  crm: "إدارة العملاء (CRM)",
  automation: "أتمتة",
  security: "أمان",
  analytics: "تحليلات",
  web: "ويب",
  cms: "إدارة محتوى (CMS)",
  seo: "تحسين البحث (SEO)",
  rtl: "دعم RTL",
  webhooks: "ربط Webhooks",
  operations: "العمليات",
};

export function localizePortfolioTag(tag: string, locale: Locale): string {
  if (locale !== "ar") return tag;
  return TAG_AR_MAP[tag.trim().toLowerCase()] ?? tag;
}

interface ShowcaseMeta {
  problem_en: string;
  problem_ar: string;
  solution_en: string;
  solution_ar: string;
  capabilities_en: string[];
  capabilities_ar: string[];
  projectType: string;
  solutionInterest: string;
}

const SHOWCASE_DETAILS: Record<string, ShowcaseMeta> = {
  "showcase-ops-command-center": {
    problem_en:
      "Growing teams lose visibility and time across fragmented spreadsheets, chat approvals, and manual status updates.",
    problem_ar:
      "تفقد الفرق النامية وضوح الرؤية وكثيراً من الوقت بسبب الجداول المتفرقة، والموافقات عبر المحادثات، وتحديثات الحالة اليدوية.",
    solution_en:
      "A unified bilingual operations panel combining task tracking, multi-step approval queues, role-based access control, immutable audit logs, and secure CSV exports.",
    solution_ar:
      "لوحة عمليات موحّدة ثنائية اللغة تجمع تتبّع المهام، وطوابير الموافقات المتعددة، والصلاحيات المبنية على الأدوار (RBAC)، وسجل تدقيق غير قابل للتعديل، وتصدير CSV آمن.",
    capabilities_en: [
      "Role-based access control (RBAC) across teams",
      "Multi-step approval workflows & queue tracking",
      "Append-only audit trail for every change",
      "Bilingual AR/EN RTL interface with CSV reporting",
    ],
    capabilities_ar: [
      "صلاحيات مبنية على الأدوار (RBAC) لمختلف الفرق",
      "سير موافقات متعددة المراحل وتتبّع الطوابير",
      "سجل تدقيق دائم (إضافة فقط) لكل تعديل",
      "واجهة ثنائية اللغة عربية/إنجليزية بدعم RTL وتقارير CSV",
    ],
    projectType: "dashboard",
    solutionInterest: "sme-ops-dashboard",
  },
  "showcase-bilingual-lead-crm": {
    problem_en:
      "Inbound leads scatter across email threads, chat apps, and unprotected forms — causing missed follow-ups and spam clutter.",
    problem_ar:
      "تتشتت طلبات العملاء بين البريد وتطبيقات المحادثة والنماذج غير المحمية، ما يؤدي إلى ضياع الفرص وتراكم الرسائل المزعجة.",
    solution_en:
      "A protected Smart Contact intake pipeline paired with a stage-based CRM (New to Won), private staff notes, secure attachments, and a sanitized 16-column CSV export.",
    solution_ar:
      "مسار استقبال ذكي محمي بـ Turnstile وحدود الاستخدام، مرتبط بنظام CRM بمراحل واضحة (جديد ← صفقة رابحة)، وملاحظات داخلية، ومرفقات خاصة، وتصدير CSV آمن من 16 عموداً.",
    capabilities_en: [
      "Turnstile bot protection & 4-window rate limiting",
      "Stage-gated pipeline (New → In review → Contacted → Won)",
      "Private file attachments & internal team notes",
      "Sanitized 16-column CSV export with RBAC gating",
    ],
    capabilities_ar: [
      "حماية Turnstile من البوتات وحدود إرسال ذكية",
      "مراحل متابعة محكومة (جديد ← قيد المراجعة ← تم التواصل ← رابحة)",
      "مرفقات خاصة وملاحظات داخلية للفريق فقط",
      "تصدير CSV آمن من 16 عموداً خاضع للصلاحيات",
    ],
    projectType: "crm",
    solutionInterest: "lead-crm-hub",
  },
  "showcase-editorial-cms-platform": {
    problem_en:
      "Marketing and leadership teams wait on engineering cycles just to update bilingual copy, toggle sections, or refine SEO metadata.",
    problem_ar:
      "تضطر فرق التسويق والإدارة إلى انتظار المطورين لمجرد تعديل النصوص الثنائية اللغة، أو إظهار وإخفاء الأقسام، أو تحديث بيانات SEO.",
    solution_en:
      "An SSR-first bilingual brand platform backed by a visual CMS with native AR/EN RTL mirroring, instant light/dark themes, section toggles, and per-page SEO controls.",
    solution_ar:
      "منصة علامة تجارية تعتمد على SSR مدعومة بلوحة إدارة محتوى مرئية تدعم العربية/الإنجليزية وRTL، وتبديل المظهر الفوري، والتحكم في ظهور الأقسام وبيانات SEO لكل صفحة.",
    capabilities_en: [
      "Native AR/EN RTL architecture with cookie-backed SSR",
      "Zero-code content, navigation & section visibility toggles",
      "Per-page SEO metadata, Open Graph & sitemap automation",
      "Fast edge delivery with strict security headers",
    ],
    capabilities_ar: [
      "بنية عربية/إنجليزية أصلية بدعم RTL وSSR متوافق",
      "تحرير المحتوى والتنقل وإظهار/إخفاء الأقسام دون برمجة",
      "إدارة SEO وOpen Graph وخريطة الموقع تلقائياً",
      "أداء سريع عبر الحافة مع ترويسات أمان صارمة",
    ],
    projectType: "website",
    solutionInterest: "bilingual-marketing-cms",
  },
  "showcase-workflow-automation-pack": {
    problem_en:
      "Repetitive manual handoffs between forms, CRMs, and team channels create delays, dropped approvals, and avoidable errors.",
    problem_ar:
      "تؤدي التنقلات اليدوية المتكررة بين النماذج وأنظمة CRM وقنوات الفريق إلى بطء التنفيذ، وتأخر الموافقات، وأخطاء قابلة للتفادي.",
    solution_en:
      "A webhook-driven automation engine handling intake triggers, routing rules, SLA reminders, and append-only execution logs for reliable operations.",
    solution_ar:
      "محرك أتمتة مبني على Webhooks يدير محفّزات الاستقبال، وقواعد التوجيه، وتنبيهات الالتزام بالوقت (SLA)، وسجل تنفيذ موثّق لعمليات أكثر موثوقية.",
    capabilities_en: [
      "Webhook-triggered onboarding & approval routing",
      "Notification dispatch to email, chat & CRM tools",
      "SLA timers, retries & failure alerts",
      "Append-only execution log for full traceability",
    ],
    capabilities_ar: [
      "محفّزات Webhooks لتوجيه التسجيل والموافقات تلقائياً",
      "إرسال إشعارات للبريد وقنوات الفريق وأنظمة CRM",
      "تنبيهات SLA وإعادة المحاولة وتنبيهات الأعطال",
      "سجل تنفيذ دائم لتتبّع كل عملية بدقة",
    ],
    projectType: "automation",
    solutionInterest: "automation-workflow-pack",
  },
};

export interface ResolvedPortfolioDetails {
  slug: string;
  title: string;
  client: string;
  summary: string;
  coverUrl: string;
  problem: string;
  solution: string;
  capabilities: string[];
  tags: string[];
  projectType: string;
  solutionInterest: string;
}

export function resolvePortfolioDetails(
  item: Record<string, unknown>,
  locale: Locale,
): ResolvedPortfolioDetails {
  const slug = String(item["slug"] ?? "");
  const title = localizedField(item, "title", locale);
  const client = localizedField(item, "client", locale);
  const summary = localizedField(item, "summary", locale);
  const coverUrl = typeof item["cover_image_url"] === "string" ? item["cover_image_url"] : "";
  const rawTags = Array.isArray(item["tags"]) ? (item["tags"] as string[]) : [];
  const tags = rawTags.map((tag) => localizePortfolioTag(tag, locale));
  const meta = SHOWCASE_DETAILS[slug];

  if (meta) {
    return {
      slug,
      title,
      client,
      summary,
      coverUrl,
      problem: locale === "ar" ? meta.problem_ar : meta.problem_en,
      solution: locale === "ar" ? meta.solution_ar : meta.solution_en,
      capabilities: locale === "ar" ? meta.capabilities_ar : meta.capabilities_en,
      tags,
      projectType: meta.projectType,
      solutionInterest: meta.solutionInterest,
    };
  }

  return {
    slug,
    title,
    client,
    summary,
    coverUrl,
    problem: "",
    solution: summary,
    capabilities: [],
    tags,
    projectType: "website",
    solutionInterest: "",
  };
}

export function buildPortfolioHandoffMessage(
  details: ResolvedPortfolioDetails,
  locale: Locale,
): string {
  const items = details.capabilities.length ? details.capabilities : details.tags;
  const list = items.length > 0 ? items.join(locale === "ar" ? "، " : ", ") : details.title;
  return locale === "ar"
    ? `التصور: ${details.title}\nالوحدات المفعلة: ${list}\nملاحظة: طلب مشروع مشابه استناداً إلى نموذج العرض في معرض الأعمال.`
    : `Concept: ${details.title}\nEnabled modules: ${list}\nNote: Requesting a similar project based on this portfolio showcase.`;
}
