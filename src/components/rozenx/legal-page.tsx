import { useTranslation } from "react-i18next";
import { usePreferences } from "./provider";
import { siteSettings } from "@/lib/site-content";
import { useSiteSettings } from "@/queries/use-site-settings";

interface LegalSection {
  title: string;
  body: string[];
}

const LAST_UPDATED = {
  en: "Last updated: December 20, 2026",
  ar: "آخر تحديث: 20 ديسمبر 2026",
};

const content: Record<"privacy" | "terms", Record<"en" | "ar", LegalSection[]>> = {
  privacy: {
    en: [
      {
        title: "Who we are",
        body: [
          "RoZenX operates https://rozenx.net to present our web product engineering, automation, and digital operations services and to receive project inquiries from prospective clients.",
        ],
      },
      {
        title: "Information we collect",
        body: [
          "When you submit an inquiry through our contact form, we collect the details you provide: your full name, email address, project description, and optional fields such as company name, phone number, project type, solution interest, estimated budget, timeline, and referral source.",
          "If you choose to upload an optional brief or file (PDF, PNG, JPG, WEBP, or ZIP, up to 10 MB), that file is validated and stored in a private storage bucket linked to your inquiry.",
          "To prevent abuse and enforce rate limits, our server processes a one-way salted cryptographic hash of the request IP address and email address along with basic non-identifying request timestamps. We do not store raw visitor IP addresses in inquiry records.",
        ],
      },
      {
        title: "How we use your information",
        body: [
          "We use inquiry data strictly to review your request, prepare relevant responses or project scopes, communicate with you regarding potential engagements, protect the site from automated spam, and monitor high-level service reliability.",
          "We do not sell, rent, or trade your personal information to third parties for advertising or profiling.",
        ],
      },
      {
        title: "Bot protection & third-party processors",
        body: [
          "Our contact form uses Cloudflare Turnstile to distinguish genuine visitors from automated spam before accepting submissions. Cloudflare may evaluate technical browser signals in accordance with Cloudflare’s Privacy Policy.",
          "Website hosting and edge delivery run on Cloudflare Workers, and inquiry records plus private file attachments are stored securely in Supabase. If email notifications are enabled, notification metadata is relayed through a transactional email provider without exposing unnecessary personal details.",
        ],
      },
      {
        title: "Cookies & local storage",
        body: [
          "We do not use advertising cookies or cross-site tracking pixels. We store only essential interface preferences in your browser’s local storage and a first-party locale cookie (`rozenx-locale`) so the site renders consistently in your chosen language (English or Arabic), appearance theme (light, dark, or system), and reduced-motion setting.",
        ],
      },
      {
        title: "Access control & security",
        body: [
          "Submitted inquiries and attachments are restricted to authorized RoZenX team members through role-based access control (RBAC) and database row-level security policies. File uploads are served only from private storage buckets and never exposed publicly.",
        ],
      },
      {
        title: "Data retention",
        body: [
          "Inquiry records and linked attachments are retained for as long as necessary to respond to your request, manage an active engagement, or meet legal and bookkeeping obligations — typically up to 24 months for inactive inquiries. Operational rate-limit and non-PII analytics records are rotated on shorter cycles (up to 12 months).",
        ],
      },
      {
        title: "Your privacy rights",
        body: [
          "You may request access to, correction of, or deletion of personal information you submitted through our contact form at any time. To exercise these rights or ask privacy-related questions, reach out through our official contact channel below.",
        ],
      },
      {
        title: "Changes & contact",
        body: [
          "We may update this Privacy Policy as our website or services evolve. Material updates will be reflected by the revision date at the top of this page.",
        ],
      },
    ],
    ar: [
      {
        title: "من نحن",
        body: [
          "تُشغّل RoZenX موقع https://rozenx.net للتعريف بخدماتنا في هندسة منتجات الويب، وأتمتة العمليات، والعمليات الرقمية، ولاستقبال استفسارات المشاريع من العملاء المحتملين.",
        ],
      },
      {
        title: "البيانات التي نجمعها",
        body: [
          "عند إرسال استفسار عبر نموذج التواصل، نجمع البيانات التي تُدخِلها: الاسم الكامل، والبريد الإلكتروني، ووصف المشروع، والحقول الاختيارية مثل اسم الشركة، ورقم الهاتف، ونوع المشروع، والحل المطلوب، والميزانية التقديرية، والمدة المستهدفة، ومصدر التعرف علينا.",
          "في حال اخترت إرفاق ملف اختياري (بصيغة PDF أو PNG أو JPG أو WEBP أو ZIP، بحد أقصى 10 ميجابايت)، يتم التحقق من سلامته وحفظه داخل مساحة تخزين خاصة ومرتبطة بطلبك فقط.",
          "وللحماية من الرسائل المزعجة وتطبيق حدود الاستخدام، يُعالج الخادم قيمة تجزئة مشفّرة ومملّحة (Hash) أحادية الاتجاه لعنوان IP والبريد الإلكتروني مع الطابع الزمني للطلب، دون حفظ عناوين IP الخام في سجلات الاستفسارات.",
        ],
      },
      {
        title: "كيف نستخدم بياناتك",
        body: [
          "نستخدم بيانات الاستفسار حصراً لمراجعة طلبك، وإعداد الردود وتصورات العمل المناسبة، والتواصل معك بشأن أي تعاون محتمل، وحماية الموقع من الإرسال الآلي، ومتابعة موثوقية الخدمة.",
          "لا نبيع بياناتك الشخصية ولا نؤجرها ولا نشاركها مع أطراف ثالثة لأغراض إعلانية أو تتبّع سلوكي.",
        ],
      },
      {
        title: "الحماية من الإرسال الآلي ومزوّدو الخدمة",
        body: [
          "يستخدم نموذج التواصل خدمة Cloudflare Turnstile للتمييز بين الزوار الحقيقيين والبرامج الآلية قبل قبول الطلب. وقد تفحص Cloudflare إشارات تقنية من المتصفح وفق سياسة الخصوصية الخاصة بها.",
          "تعمل استضافة الموقع عبر Cloudflare Workers، وتُحفظ سجلات الاستفسارات والمرفقات الخاصة بأمان داخل Supabase. وعند تفعيل إشعارات البريد الإلكتروني، تُرسل بيانات الإشعار الأساسية عبر مزوّد بريد معاملاتي موثوق دون كشف معلومات غير ضرورية.",
        ],
      },
      {
        title: "ملفات تعريف الارتباط والتخزين المحلي",
        body: [
          "لا نستخدم ملفات تعريف ارتباط إعلانية ولا بكسلات تتبّع عبر المواقع. نحتفظ فقط بتفضيلات الواجهة الأساسية داخل التخزين المحلي للمتصفح وملف تعريف ارتباط واحد من الطرف الأول لتحديد اللغة (`rozenx-locale`)، حتى يظهر الموقع مباشرة بلغتك المختارة (العربية أو الإنجليزية)، ومظهرك (فاتح أو داكن أو النظام)، وتفضيل تقليل الحركة.",
        ],
      },
      {
        title: "أمن البيانات وصلاحيات الوصول",
        body: [
          "يقتصر الوصول إلى الاستفسارات والمرفقات على أعضاء فريق RoZenX المخوّلين فقط، عبر نظام صلاحيات مبني على الأدوار (RBAC) وسياسات أمان على مستوى صفوف قاعدة البيانات (RLS). وتُخزَّن المرفقات داخل حاويات خاصة لا تُتاح للعموم.",
        ],
      },
      {
        title: "مدة الاحتفاظ بالبيانات",
        body: [
          "نحتفظ بسجلات الاستفسارات ومرفقاتها بالقدر اللازم للرد على طلبك أو إدارة المشروع أو الوفاء بالالتزامات النظامية — وعادةً لمدة تصل إلى 24 شهراً للاستفسارات غير النشطة. أما سجلات حدود الاستخدام والإحصاءات غير الشخصية فتُدار لفترات أقصر (تصل إلى 12 شهراً).",
        ],
      },
      {
        title: "حقوقك المتعلقة بالخصوصية",
        body: [
          "يحق لك في أي وقت طلب الاطلاع على البيانات الشخصية التي أرسلتها عبر نموذج التواصل، أو تصحيحها، أو حذفها. لممارسة هذه الحقوق أو لطرح أي استفسار حول الخصوصية، يمكنك التواصل معنا عبر القناة الرسمية أدناه.",
        ],
      },
      {
        title: "التحديثات والتواصل",
        body: [
          "قد نُحدّث سياسة الخصوصية هذه عند تطوير الموقع أو الخدمات، وسيظهر أي تحديث من خلال تاريخ آخر تعديل أعلى هذه الصفحة.",
        ],
      },
    ],
  },
  terms: {
    en: [
      {
        title: "Acceptance of terms",
        body: [
          "By accessing or using https://rozenx.net, you agree to these Terms of Use. If you do not agree, please discontinue use of the site.",
        ],
      },
      {
        title: "Informational nature & showcases",
        body: [
          "Content on this website — including service descriptions, interactive Solution Builder estimates, timelines, and studio showcase concepts — is provided for informational and scoping purposes only. Indicative outputs do not constitute a binding commercial offer, fixed quote, or service agreement until confirmed in a signed statement of work.",
        ],
      },
      {
        title: "Acceptable use",
        body: [
          "You agree not to misuse the website, submit unlawful, deceptive, or malicious content or files, attempt to bypass security verification or rate limits, probe private routes or administrative endpoints, or interfere with the normal operation of the service.",
        ],
      },
      {
        title: "Intellectual property",
        body: [
          "All original text, interface designs, graphics, illustrations, trademarks, and software powering https://rozenx.net remain the property of RoZenX unless otherwise stated. You may not copy, resell, or redistribute site materials without prior written permission.",
          "Client project code ownership and licensing terms are governed separately by each engagement’s written contract.",
        ],
      },
      {
        title: "Third-party services & links",
        body: [
          "This website may reference or integrate third-party services (such as bot protection, hosting, or optional external links). RoZenX is not responsible for the independent content, availability, or policies of third-party websites.",
        ],
      },
      {
        title: "Availability & changes",
        body: [
          "We strive to keep https://rozenx.net accurate and accessible, but uninterrupted availability is not guaranteed. We may modify, suspend, or update website content, features, or these Terms at any time.",
        ],
      },
      {
        title: "Disclaimers & limitation of liability",
        body: [
          "To the fullest extent permitted by applicable law, this website is provided “as is” without warranties of any kind. RoZenX shall not be liable for any indirect, incidental, or consequential damages arising from reliance on informational estimates or temporary unavailability of the site.",
        ],
      },
      {
        title: "Contact",
        body: [
          "For questions about these Terms of Use or an active project proposal, please reach out through our official contact channel below or via the inquiry form on the homepage.",
        ],
      },
    ],
    ar: [
      {
        title: "القبول بالشروط",
        body: [
          "باستخدامك لموقع https://rozenx.net أو تصفّحه، فإنك توافق على شروط الاستخدام هذه. وإذا لم تكن موافقاً عليها، يرجى التوقف عن استخدام الموقع.",
        ],
      },
      {
        title: "الطبيعة المعلوماتية ونماذج العرض",
        body: [
          "تُقدَّم محتويات هذا الموقع — بما في ذلك وصف الخدمات، وتقديرات أداة تصور الحل، والجداول الزمنية، ونماذج عرض الاستوديو — لأغراض تعريفية وتخطيطية فقط. ولا تُعدّ المخرجات التقديرية عرضاً تجارياً ملزماً أو اتفاقية تنفيذ نهائية إلا بعد تأكيدها ضمن اتفاقية أو نطاق عمل مكتوب وموقّع.",
        ],
      },
      {
        title: "الاستخدام المقبول",
        body: [
          "توافق على عدم إساءة استخدام الموقع، أو إرسال محتوى أو ملفات ضارة أو غير مشروعة، أو محاولة تجاوز التحقق الأمني أو حدود الإرسال، أو فحص المسارات الإدارية والخاصة، أو تعطيل التشغيل الطبيعي للخدمة.",
        ],
      },
      {
        title: "الملكية الفكرية",
        body: [
          "تبقى جميع النصوص والتصاميم والرسوم التوضيحية والعلامات التجارية والبرمجيات الأصلية في موقع https://rozenx.net ملكاً لـ RoZenX ما لم يُذكر خلاف ذلك، ولا يجوز نسخها أو إعادة توزيعها دون إذن كتابي مسبق.",
          "أما ملكية الكود البرمجي وشروط الترخيص لمشاريع العملاء فتُنَظَّم بشكل مستقل ضمن عقد كل مشروع.",
        ],
      },
      {
        title: "خدمات وروابط الأطراف الثالثة",
        body: [
          "قد يعتمد الموقع على خدمات أطراف ثالثة (مثل الاستضافة والحماية من الإرسال الآلي) أو يتضمن روابط خارجية. ولا تتحمل RoZenX مسؤولية محتوى أو سياسات أو توافر المواقع الخارجية المستقلة.",
        ],
      },
      {
        title: "توفّر الخدمة والتعديلات",
        body: [
          "نسعى للحفاظ على دقة الموقع وإتاحته باستمرار، لكننا لا نضمن عمله دون انقطاع. ويحق لنا تعديل أو تحديث محتوى الموقع أو ميزاته أو هذه الشروط في أي وقت.",
        ],
      },
      {
        title: "إخلاء المسؤولية وحدودها",
        body: [
          "يُقدَّم هذا الموقع «كما هو» دون ضمانات صريحة أو ضمنية بالقدر الذي يسمح به القانون المعمول به. ولا تتحمل RoZenX مسؤولية أي أضرار غير مباشرة أو عرضية تنشأ عن الاعتماد على تقديرات معلوماتية أو انقطاع مؤقت للخدمة.",
        ],
      },
      {
        title: "التواصل",
        body: [
          "لأي استفسار حول شروط الاستخدام أو عروض المشاريع، يمكنك التواصل معنا عبر القناة الرسمية أدناه أو عبر نموذج التواصل في الصفحة الرئيسية.",
        ],
      },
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
  const sections = content[kind][locale];

  return (
    <main id="main" tabIndex={-1} className="site-container py-20">
      <div className="mx-auto max-w-3xl">
        <p className="section-label">RoZenX / {locale === "ar" ? "قانوني" : "Legal"}</p>
        <h1 className="section-title mt-5">{t(kind)}</h1>
        <p className="mt-4 text-sm text-muted-foreground">{LAST_UPDATED[locale]}</p>
        <div className="mt-10 border-t">
          {sections.map((section, i) => (
            <section key={section.title} className="border-b py-7">
              <h2 className="text-lg font-semibold">
                <span className="me-3 text-xs text-primary">
                  {kind === "privacy" ? "P" : "T"}
                  {i + 1}
                </span>
                {section.title}
              </h2>
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">
                {section.body.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
              {i === sections.length - 1 && email && (
                <a
                  href={`mailto:${email}`}
                  className="mt-4 inline-flex text-sm text-primary underline"
                >
                  {email}
                </a>
              )}
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
