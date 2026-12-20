import type { Locale } from "./preferences";
import heroAsset from "@/assets/rozenx-studio.webp.asset.json";
import { resolveSolutionProjectType } from "./builder-handoff";
import { isSafeHref } from "./admin/url-validation";
export interface Localized {
  [key: string]: unknown;
}
export function localizedField(row: Localized, field: string, locale: Locale): string {
  const ar = row[`${field}_ar`];
  const en = row[`${field}_en`];
  return locale === "ar" && typeof ar === "string" && ar.trim()
    ? ar
    : typeof en === "string"
      ? en
      : "";
}
export interface Offering extends Localized {
  id?: string;
  slug: string;
  title_en: string;
  title_ar: string;
  summary_en: string;
  summary_ar: string;
  description_en: string;
  description_ar: string;
  highlights_en: string[];
  highlights_ar: string[];
  is_published: boolean;
  project_type: string;
  sort_order: number;
  icon?: string | null;
  cta_label_en?: string | null;
  cta_label_ar?: string | null;
  pitch_en?: string;
  pitch_ar?: string;
}
function offering(
  slug: string,
  title_en: string,
  title_ar: string,
  summary_en: string,
  summary_ar: string,
  highlights_en: string[],
  highlights_ar: string[],
  project_type: string,
  sort_order: number,
): Offering {
  return {
    id: slug,
    slug,
    title_en,
    title_ar,
    summary_en,
    summary_ar,
    description_en: summary_en,
    description_ar: summary_ar,
    highlights_en,
    highlights_ar,
    project_type,
    sort_order,
    is_published: true,
    icon: null,
    cta_label_en: null,
    cta_label_ar: null,
    pitch_en: summary_en,
    pitch_ar: summary_ar,
  };
}
export const services: Offering[] = [
  offering(
    "web-product-engineering",
    "Web & Product Engineering",
    "هندسة الويب والمنتجات",
    "From an ambitious idea to a secure, production-ready digital product.",
    "من فكرة طموحة إلى منتج رقمي آمن وجاهز للإنتاج.",
    ["Web applications", "Product engineering", "Secure delivery"],
    ["تطبيقات الويب", "هندسة المنتجات", "تسليم آمن"],
    "web-product-engineering",
    1,
  ),
  offering(
    "business-process-automation",
    "Business Process Automation",
    "أتمتة عمليات الأعمال",
    "Connected workflows that turn repetitive work into reliable operations.",
    "سير عمل مترابط يحوّل الأعمال المتكررة إلى عمليات موثوقة.",
    ["Workflow design", "System integration", "Approvals & reporting"],
    ["تصميم سير العمل", "تكامل الأنظمة", "الموافقات والتقارير"],
    "business-process-automation",
    2,
  ),
  offering(
    "digital-operations-growth",
    "Digital Operations & Growth",
    "العمليات الرقمية والنمو",
    "A considered digital foundation for efficient operations and sustainable growth.",
    "أساس رقمي مدروس لعمليات فعّالة ونمو مستدام.",
    ["Digital strategy", "Operational dashboards", "Growth measurement"],
    ["استراتيجية رقمية", "لوحات تحكم تشغيلية", "قياس النمو"],
    "digital-operations-growth",
    3,
  ),
];
export const solutions: Offering[] = [
  offering(
    "sme-ops-dashboard",
    "SME Operations Dashboard",
    "لوحة تحكم عمليات المنشأة",
    "Centralize tasks, approvals, and reporting in one secure panel.",
    "اجمع المهام والموافقات والتقارير في لوحة تحكم واحدة آمنة.",
    ["RBAC roles", "Audit log", "CSV export"],
    ["أدوار وصلاحيات", "سجل تدقيق", "تصدير CSV"],
    "dashboard",
    1,
  ),
  offering(
    "startup-mvp-blueprint",
    "Startup MVP Blueprint",
    "مخطط منتج أولي للشركات الناشئة",
    "Launch a production-grade MVP in weeks, not months.",
    "أطلق منتجاً أولياً جاهزاً للإنتاج في أسابيع، لا أشهر.",
    ["Authentication", "Billing-ready", "Bilingual"],
    ["تسجيل الدخول", "جاهز للفوترة", "ثنائي اللغة"],
    "mvp",
    2,
  ),
  offering(
    "lead-crm-hub",
    "Lead & CRM Hub",
    "مركز إدارة العملاء والفرص",
    "Capture, qualify, and follow up on every inquiry.",
    "استقبل كل استفسار، وقيّم جاهزيته، وتابعه حتى إتمام الصفقة.",
    ["Status pipeline", "Notes", "Analytics"],
    ["مراحل الفرص", "ملاحظات", "تحليلات"],
    "crm",
    3,
  ),
  offering(
    "bilingual-marketing-cms",
    "Bilingual Marketing Site + CMS",
    "موقع تسويقي ثنائي اللغة + لوحة تحكم",
    "Manage bilingual content without code.",
    "تحكّم في محتواك العربي والإنجليزي بسهولة ودون حاجة للبرمجة.",
    ["CMS", "SEO metadata", "Section toggles"],
    ["إدارة المحتوى", "بيانات البحث", "إظهار الأقسام"],
    "website",
    4,
  ),
  offering(
    "automation-workflow-pack",
    "Automation Workflow Pack",
    "حزمة أتمتة سير العمل",
    "Automate repetitive business processes end-to-end.",
    "حوّل المهام المتكررة إلى مسارات عمل مؤتمتة ومترابطة بالكامل.",
    ["Triggers", "Approvals", "Audit"],
    ["محفّزات", "موافقات", "تدقيق"],
    "automation",
    5,
  ),
  offering(
    "personal-brand-studio",
    "Personal Brand Studio",
    "استوديو العلامة الشخصية",
    "A polished digital presence for creators and professionals.",
    "حضور رقمي احترافي يُبرز أعمالك وخبرتك بأفضل صورة.",
    ["Portfolio", "Contact hub", "Analytics"],
    ["معرض أعمال", "مركز تواصل", "تحليلات"],
    "brand",
    6,
  ),
];
export const siteSettings = {
  hero: {
    eyebrow_en: "Digital studio for ambitious teams",
    eyebrow_ar: "استوديو رقمي للفرق الطموحة",
    title_en: "We bring your digital dreams to reality.",
    title_ar: "نُحوّل أحلامك الرقمية إلى واقع.",
    title_dark_en: "From digital dreams to real-world products.",
    title_dark_ar: "من الحلم الرقمي إلى منتج حقيقي على أرض الواقع.",
    sub_en:
      "High-craft digital execution for startups, SMEs, entrepreneurs, and ambitious individuals — from strategy to secure, production-ready delivery.",
    sub_ar:
      "تنفيذ رقمي عالي الجودة للشركات الناشئة والمنشآت والأفراد — من الاستراتيجية إلى تسليم آمن جاهز للإنتاج.",
    cta_primary_en: "Start a project",
    cta_primary_ar: "ابدأ مشروعك",
    cta_primary_href: "/#contact",
    cta_secondary_en: "Explore solutions",
    cta_secondary_ar: "استكشف الحلول",
    cta_secondary_href: "/#solutions",
    trust_line_en: "24h response · Fixed milestones · Full code ownership",
    trust_line_ar: "رد خلال 24 ساعة · مراحل تسليم واضحة · ملكية كاملة للكود",
    image_url: heroAsset.url,
    image_alt_en: "Sculptural violet architecture in a bright digital design studio",
    image_alt_ar: "مجسم معماري بنفسجي في استوديو تصميم رقمي مضيء",
  },
  contact_channels: {
    official_email: "",
    whatsapp_number: null,
    whatsapp_url: null,
    linkedin_url: null,
    x_url: null,
    calendly_url: null,
    show_official_email: false,
    show_whatsapp: false,
    show_linkedin: false,
    show_x: false,
    show_calendly: false,
  },
  brand_assets: {
    logo_light_url: "",
    logo_dark_url: "",
    favicon_url: "",
    og_default_image_url: "",
    logo_alt_en: "RoZenX",
    logo_alt_ar: "روزنكس",
  },
  site_defaults: {
    site_name_en: "RoZenX",
    site_name_ar: "روزنكس",
    tagline_en: "",
    tagline_ar: "",
    default_locale: "en",
    default_theme: "system",
    twitter_handle: null,
  },
  maintenance: { is_enabled: false, message_en: "We’ll be back soon.", message_ar: "سنعود قريباً." },
};
export const sectionsVisibility = Object.fromEntries(
  ["hero", "services", "solutions", "process", "portfolio", "faq", "contact", "footer"].map(
    (section) => [section, true],
  ),
);
export function visibleSection(
  id: string,
  visibility: Record<string, boolean> = sectionsVisibility,
) {
  return visibility[id] === true;
}
export function publicOfferings(rows: Offering[]) {
  return rows.filter((row) => row.is_published).sort((a, b) => a.sort_order - b.sort_order);
}
export const navLinks = [
  ...["services", "solutions", "process", "portfolio", "faq", "contact"].map((key, sort_order) => ({
    key,
    location: "footer",
    is_visible: true,
    sort_order,
  })),
  { key: "privacy", location: "footer", is_visible: true, sort_order: 6 },
  { key: "terms", location: "footer", is_visible: true, sort_order: 7 },
];
export const copy = {
  en: {
    servicesIntro: "End-to-end digital delivery from a single multidisciplinary team.",
    learn: "Learn more",
    engagementTitle: "How we engage",
    engagementIntro: "Choose the collaboration pace that matches your stage.",
    engagementCta: "Discuss this model",
    engagementModels: [
      {
        title: "Blueprint Sprint",
        summary: "Scope, architecture, and roadmap before committing to a full build.",
        highlights: ["Requirements workshop", "System architecture", "Milestone plan"],
      },
      {
        title: "Custom Build",
        summary: "End-to-end design, engineering, QA, and secure production launch.",
        highlights: ["Bilingual UX/UI", "Full-stack build", "Production deployment"],
      },
      {
        title: "Ongoing Partner",
        summary: "Continuous iteration, optimization, and dedicated support post-launch.",
        highlights: ["Feature iterations", "Performance & security", "Priority support"],
      },
    ],
    solutionsTitle: "On-Demand Ready Concepts",
    solutionsIntro:
      "Proven blueprints you can request today and evolve into a live product whenever you're ready.",
    request: "Request This Solution",
    concept: "Ready concept",
    processTitle: "How RoZenX Delivers",
    portfolioTitle: "Featured Work",
    portfolioEmpty:
      "Selected case studies are being published soon — reach out for a private walkthrough.",
    faqTitle: "A few things you might be wondering.",
    contactTitle: "Smart Contact Hub",
    contactIntro: "Share your goals and scope — our team replies within 24 hours.",
    company: "Company",
    legal: "Legal",
    steps: ["Discover", "Design", "Engineer", "Launch", "Support"],
    stepText: [
      "Understand your vision, goals, and the people you serve.",
      "Shape a clear experience and a considered visual direction.",
      "Build a secure, reliable product with care in every detail.",
      "Test, refine, and bring your product into the real world.",
      "Maintain reliability and keep evolving your product as your business grows.",
    ],
    faq: [
      [
        "How can we work together?",
        "We offer project-based engagements and ongoing support. We begin by understanding your goals and agreeing on a clear scope.",
      ],
      [
        "How long does a project take?",
        "Timelines depend on scope, complexity, and readiness. We outline milestones and delivery expectations during discovery.",
      ],
      [
        "Do you support Arabic and RTL?",
        "Yes. Arabic and English are built in from day one, including native RTL layouts and natural copy tailored to each audience.",
      ],
      [
        "How do you approach security?",
        "We design with least-privilege access, role-based permissions, row-level security where appropriate, and careful handling of sensitive data.",
      ],
      [
        "What happens after launch?",
        "We can provide maintenance, improvements, and ongoing operational support through an agreed engagement.",
      ],
    ],
  },
  ar: {
    servicesIntro: "حلول رقمية متكاملة يُنفّذها فريق واحد متعدد التخصصات.",
    learn: "اعرف المزيد",
    engagementTitle: "نماذج العمل والتعاون",
    engagementIntro: "اختر أسلوب التعاون الأنسب لمرحلة مشروعك.",
    engagementCta: "ناقش هذا النموذج",
    engagementModels: [
      {
        title: "مخطط وتأسيس المشروع",
        summary: "تحديد النطاق والهيكلة التقنية وخارطة الطريق قبل بدء التنفيذ الكامل.",
        highlights: ["ورشة تحديد المتطلبات", "الهندسة المعمارية للنظام", "خطة ومراحل تسليم واضحة"],
      },
      {
        title: "بناء منتج مخصص",
        summary: "تصميم وهندسة واختبار وإطلاق متكامل لمنتج رقمي جاهز للإنتاج.",
        highlights: ["تجربة مستخدم ثنائية اللغة", "تطوير متكامل وآمن", "إطلاق فعلي للإنتاج"],
      },
      {
        title: "شريك تقني مستمر",
        summary: "تطوير متواصل وتحسين للأداء ودعم تقني مخصّص بعد الإطلاق.",
        highlights: ["تطوير ميزات متتابعة", "تحسين الأداء والأمان", "دعم فني بأولوية"],
      },
    ],
    solutionsTitle: "حلول جاهزة للإطلاق",
    solutionsIntro: "تصوّرات عملية جاهزة للطلب اليوم، نطوّرها معك إلى منتج متكامل وقتما تكون مستعداً.",
    request: "اطلب هذا الحل",
    concept: "حل جاهز",
    processTitle: "منهجية العمل في روزنكس",
    portfolioTitle: "أعمال مختارة",
    portfolioEmpty: "نعمل حالياً على توثيق دراسات الحالة — تواصل معنا لطلب عرض خاص لنماذج أعمالنا.",
    faqTitle: "إجابات واضحة عن أبرز التساؤلات.",
    contactTitle: "مركز التواصل الذكي",
    contactIntro: "شاركنا فكرتك أو احتياجك، وسيتواصل معك فريقنا خلال 24 ساعة.",
    company: "الشركة",
    legal: "قانوني",
    steps: ["الاستكشاف", "التصميم", "الهندسة", "الإطلاق", "الدعم"],
    stepText: [
      "نفهم رؤيتك وأهدافك واحتياجات جمهورك بدقة.",
      "نصمّم تجربة مستخدم واضحة وتوجّهاً بصرياً يليق بعلامتك.",
      "نبني منتجاً آمناً وموثوقاً بعناية في كل تفصيل تقني.",
      "نختبر الأداء ونُتقن التفاصيل قبل إطلاق منتجك بثقة.",
      "نواكب استقرار منتجك ونطوّره باستمرار مع نمو أعمالك.",
    ],
    faq: [
      [
        "كيف يمكننا العمل معاً؟",
        "نتيح العمل عبر مشاريع محددة النطاق أو عقود دعم مستمرة. نبدأ دائماً بفهم أهدافك والاتفاق على خطة عمل واضحة.",
      ],
      [
        "كم يستغرق المشروع؟",
        "تعتمد المدة على نطاق المشروع وتعقيده وجاهزية المتطلبات. نحدّد المراحل ومواعيد التسليم بوضوح خلال مرحلة الاستكشاف.",
      ],
      [
        "هل تدعمون العربية واتجاه RTL؟",
        "نعم. نبني التجربة بالعربية والإنجليزية منذ اليوم الأول، بما يشمل التخطيط من اليمين إلى اليسار (RTL) وصياغة أصيلة لكل لغة.",
      ],
      [
        "كيف تتعاملون مع الأمان؟",
        "نطبّق مبدأ أقل الصلاحيات اللازمة، وصلاحيات قائمة على الأدوار (RBAC)، وحماية البيانات على مستوى الصفوف (RLS) مع عناية دقيقة بالمعلومات الحساسة.",
      ],
      [
        "ماذا يحدث بعد الإطلاق؟",
        "نقدّم الصيانة والتحديثات والدعم التشغيلي المستمر بعد الإطلاق ضمن اتفاقية واضحة تناسب احتياجك.",
      ],
    ],
  },
};
export function contactLinks(channels = siteSettings.contact_channels) {
  const result: { name: string; href: string }[] = [];
  if (channels.show_official_email && channels.official_email)
    result.push({ name: channels.official_email, href: `mailto:${channels.official_email}` });
  for (const [flag, url, name] of [
    ["show_whatsapp", "whatsapp_url", "WhatsApp"],
    ["show_linkedin", "linkedin_url", "LinkedIn"],
    ["show_x", "x_url", "X"],
    ["show_calendly", "calendly_url", "Calendly"],
  ] as const) {
    const value =
      url === "whatsapp_url"
        ? (channels[url] ??
          ((channels as { whatsapp_number?: string | null }).whatsapp_number
            ? "https://wa.me/" +
              ((channels as { whatsapp_number?: string | null }).whatsapp_number as string).replace(
                /\D/g,
                "",
              )
            : null))
        : channels[url];
    if (channels[flag] && value && isSafeHref(value) && value.startsWith("https://"))
      result.push({ name, href: value });
  }
  return result;
}

function strArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}
function strOr(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}
/** Normalize a live DB row (services/solutions) into the Offering shape used by cards/detail. */
export function normalizeOffering(
  row: Record<string, unknown>,
  kind: "service" | "solution",
): Offering {
  const isSolution = kind === "solution";
  const pitchEn = strOr(row["pitch_en"]);
  const pitchAr = strOr(row["pitch_ar"]);
  const summaryEn = strOr(row["summary_en"], pitchEn);
  const summaryAr = strOr(row["summary_ar"], pitchAr);
  const slug = strOr(row["slug"]);
  return {
    id: strOr(row["id"], slug),
    slug,
    title_en: strOr(row["title_en"]),
    title_ar: strOr(row["title_ar"]),
    summary_en: isSolution ? pitchEn || summaryEn : summaryEn,
    summary_ar: isSolution ? pitchAr || summaryAr : summaryAr,
    description_en: strOr(row["description_en"], summaryEn),
    description_ar: strOr(row["description_ar"], summaryAr),
    highlights_en: strArray(row["highlights_en"]),
    highlights_ar: strArray(row["highlights_ar"]),
    is_published: row["is_published"] !== false,
    project_type: isSolution
      ? resolveSolutionProjectType(slug, strOr(row["project_type"]))
      : strOr(row["project_type"], slug),
    sort_order: typeof row["sort_order"] === "number" ? row["sort_order"] : 0,
    icon: typeof row["icon"] === "string" ? row["icon"] : null,
    cta_label_en: typeof row["cta_label_en"] === "string" ? row["cta_label_en"] : null,
    cta_label_ar: typeof row["cta_label_ar"] === "string" ? row["cta_label_ar"] : null,
    pitch_en: pitchEn || summaryEn,
    pitch_ar: pitchAr || summaryAr,
  };
}
