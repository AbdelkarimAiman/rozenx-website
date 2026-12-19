import { useTranslation } from "react-i18next";
import { usePreferences } from "./provider";
import { siteSettings } from "@/lib/site-content";
import { useSiteSettings } from "@/queries/use-site-settings";
const outlines = {
  privacy: {
    en: [
      "Who we are",
      "What we collect",
      "Lawful bases",
      "Who sees it",
      "Processors",
      "Cookies & localStorage",
      "Retention",
      "Your rights",
      "Security",
      "International transfers",
      "Children",
      "Changes & contact",
    ],
    ar: [
      "من نحن",
      "البيانات التي نجمعها",
      "الأسس القانونية",
      "من يطّلع على البيانات",
      "معالجو البيانات",
      "ملفات تعريف الارتباط والتخزين المحلي",
      "مدة الاحتفاظ بالبيانات",
      "حقوقك",
      "أمن البيانات",
      "نقل البيانات دولياً",
      "خصوصية القُصَّر",
      "التعديلات والتواصل",
    ],
  },
  terms: {
    en: [
      "Acceptance",
      "Informational blueprint nature",
      "Acceptable use",
      "Intellectual property",
      "Third-party links",
      "Availability",
      "Disclaimers",
      "Liability",
      "Changes",
      "Governing law & contact",
    ],
    ar: [
      "القبول بالشروط",
      "طبيعة التصورات والمعلومات",
      "الاستخدام المقبول",
      "الملكية الفكرية",
      "روابط الأطراف الثالثة",
      "توفّر الخدمة",
      "إخلاء المسؤولية والضمانات",
      "حدود المسؤولية",
      "التعديلات على الشروط",
      "القانون الواجب التطبيق والتواصل",
    ],
  },
};
export function LegalPage({ kind }: { kind: "privacy" | "terms" }) {
  const { locale } = usePreferences();
  const { t } = useTranslation();
  const live = useSiteSettings("contact_channels");
  const channels = (live.data ?? siteSettings.contact_channels) as {
    official_email?: string | null;
  };
  const email = channels.official_email ?? siteSettings.contact_channels.official_email;
  return (
    <main id="main" tabIndex={-1} className="site-container py-20">
      <div className="mx-auto max-w-3xl">
        <p className="section-label">RoZenX / {locale === "ar" ? "قانوني" : "Legal"}</p>
        <h1 className="section-title mt-5">{t(kind)}</h1>
        <p
          role="status"
          className="my-8 border-s-2 border-primary bg-accent p-5 text-sm text-accent-foreground"
        >
          {locale === "ar"
            ? "المحتوى القانوني قيد المراجعة والإعداد — يمثّل هذا النص هيكلاً أولياً ولا يُعدّ سياسة نافذة بعد."
            : "Legal content is pending final review and publication. This is a draft outline, not an effective policy."}
        </p>
        {outlines[kind][locale].map((title, i) => (
          <section key={title} className="border-b py-6">
            <h2 className="text-lg font-semibold">
              <span className="me-3 text-xs text-primary">
                {kind === "privacy" ? "P" : "T"}
                {i + 1}
              </span>
              {title}
            </h2>
            {kind === "privacy" && i === 5 && (
              <p className="mt-3 text-sm text-muted-foreground">
                {locale === "ar"
                  ? "تُحفظ تفضيلات اللغة والمظهر وتقليل الحركة محلياً على جهازك فقط."
                  : "Language, appearance, and reduced-motion preferences are stored locally on your device."}
              </p>
            )}
            {kind === "privacy" && i === 6 && (
              <p className="mt-3 text-sm text-muted-foreground">
                {locale === "ar"
                  ? "مقترح للمراجعة: الاستفسارات 24 شهراً / التحليلات الخام 12 شهراً."
                  : "Proposed for review: inquiries 24 months / raw analytics 12 months."}
              </p>
            )}
            {i === outlines[kind][locale].length - 1 && email && (
              <a href={`mailto:${email}`} className="mt-3 inline-flex text-sm text-primary">
                {email}
              </a>
            )}
          </section>
        ))}
      </div>
    </main>
  );
}
