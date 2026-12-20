import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, ShieldCheck, Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { usePreferences } from "./provider";
import { solutions, localizedField, contactLinks, siteSettings } from "@/lib/site-content";
import type { ContactErrors } from "@/lib/contact-validation";
import { env } from "@/config/env";
import { useSiteSettings } from "@/queries/use-site-settings";
import { useSolutions } from "@/queries/use-solutions";
import { mergeBuilderSummary } from "@/lib/builder-handoff";
import {
  inquirySubmissionSchema,
  ATTACHMENT_MAX_BYTES,
  ATTACHMENT_MIME_TYPES,
} from "@/lib/inquiry-schema";
declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: { sitekey: string; callback: (t: string) => void }) => string;
    };
  }
}
const labels = {
  en: {
    full_name: "Full name",
    email: "Email address",
    phone: "Phone",
    company: "Company",
    project_type: "Project type",
    solution_interest: "Solution interest",
    budget_range: "Estimated budget",
    timeline: "Timeline",
    message: "Tell us about your project",
    attachment_url: "Attachment link",
    referral_source: "How did you find us?",
    optional: "Optional",
    choose: "Select an option",
    send: "Send inquiry",
    verify: "Verify you’re human",
    consent: "By submitting, you agree to our",
    privacy: "Privacy Policy",
    nameError: "Name must be between 2 and 200 characters",
    emailError: "Please enter a valid email",
    messageError: "Message is required (maximum 5,000 characters)",
    consentError: "Please agree to the Privacy Policy",
    unavailable: "Secure submission is not available yet. Your inquiry has not been sent.",
    verification: "Security verification activates automatically with live submission.",
    details: "Project details",
    none: "No specific solution",
  },
  ar: {
    full_name: "الاسم الكامل",
    email: "البريد الإلكتروني",
    phone: "الهاتف",
    company: "الشركة",
    project_type: "نوع المشروع",
    solution_interest: "الحل المطلوب",
    budget_range: "الميزانية التقديرية",
    timeline: "المدة المستهدفة",
    message: "أخبرنا عن مشروعك",
    attachment_url: "رابط المرفق",
    referral_source: "كيف تعرفت علينا؟",
    optional: "اختياري",
    choose: "اختر خياراً",
    send: "إرسال الاستفسار",
    verify: "تحقق من أنك إنسان",
    consent: "بالإرسال، فإنك توافق على",
    privacy: "سياسة الخصوصية",
    nameError: "يرجى إدخال اسم بين حرفين و200 حرف",
    emailError: "يرجى إدخال بريد إلكتروني صالح",
    messageError: "يرجى كتابة تفاصيل المشروع (بحد أقصى 5000 حرف)",
    consentError: "يرجى الموافقة على سياسة الخصوصية للمتابعة",
    unavailable: "الإرسال الآمن غير متاح حالياً. لم يتم إرسال طلبك.",
    verification: "سيتاح التحقق الأمني عند تفعيل خدمة الإرسال.",
    details: "تفاصيل إضافية للمشروع",
    none: "لا يوجد حل محدد",
  },
};
export function ContactForm({
  projectType = "",
  solutionInterest = "",
  message: initialMessage = "",
}: {
  projectType?: string;
  solutionInterest?: string;
  message?: string;
}) {
  const { locale } = usePreferences();
  const l = labels[locale];
  const [project, setProject] = useState(projectType);
  const [solution, setSolution] = useState(solutionInterest);
  const [message, setMessage] = useState(initialMessage);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<ContactErrors>({});
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [serverError, setServerError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [attachmentKey, setAttachmentKey] = useState("");
  const channelsQ = useSiteSettings("contact_channels");
  const solutionsQ = useSolutions();
  const turnstileRef = useRef<HTMLDivElement | null>(null);
  const lastAppliedRef = useRef("");
  useEffect(() => {
    setProject(projectType);
    setSolution(solutionInterest);
  }, [projectType, solutionInterest]);
  useEffect(() => {
    if (!initialMessage) return;
    if (initialMessage === lastAppliedRef.current) return;
    setMessage((prev) => {
      lastAppliedRef.current = initialMessage;
      return mergeBuilderSummary(prev, initialMessage);
    });
  }, [initialMessage]);
  useEffect(() => {
    if (!env.turnstileSiteKey || !turnstileRef.current) return;
    const render = () => {
      if (window.turnstile && turnstileRef.current) {
        window.turnstile.render(turnstileRef.current, {
          sitekey: env.turnstileSiteKey,
          callback: (t: string) => setTurnstileToken(t),
        });
      }
    };
    if (window.turnstile) render();
    else {
      const s = document.createElement("script");
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
      s.async = true;
      s.onload = render;
      document.head.appendChild(s);
    }
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const payload = {
      full_name: String(data.get("full_name") ?? ""),
      email: String(data.get("email") ?? ""),
      phone: String(data.get("phone") ?? "") || undefined,
      company: String(data.get("company") ?? "") || undefined,
      project_type: project || undefined,
      solution_interest: solution && solution !== "none" ? solution : undefined,
      budget_range: String(data.get("budget_range") ?? "") || undefined,
      timeline: String(data.get("timeline") ?? "") || undefined,
      referral_source: String(data.get("referral_source") ?? "") || undefined,
      message: String(data.get("message") ?? ""),
      source_locale: locale,
      attachment_key: attachmentKey || undefined,
      turnstile_token: turnstileToken,
      honeypot: String(data.get("honeypot") ?? ""),
    };
    const parsed = inquirySubmissionSchema.safeParse(payload);
    if (!parsed.success) {
      const errs: ContactErrors = {};
      for (const issue of parsed.error.issues) {
        const k = String(issue.path[0] ?? "");
        if (k === "full_name" || k === "email" || k === "message") {
          errs[k as keyof ContactErrors] = k;
        }
      }
      setErrors(errs);
      if (!consent) setErrors((p) => ({ ...p, consent: "consent" }));
      return;
    }
    if (!consent) {
      setErrors({ consent: "consent" });
      return;
    }
    setStatus("sending");
    setServerError(null);
    try {
      const res = await fetch("/api/public/contact-form-submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 202) {
        setStatus("success");
        form.reset();
        setAttachmentKey("");
        return;
      }
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.status === 429) {
        setServerError(
          locale === "ar"
            ? "تم تجاوز عدد الطلبات المسموح به. يرجى المحاولة بعد قليل."
            : "Too many requests. Please try again later.",
        );
      } else if (res.status === 403) {
        setServerError(
          locale === "ar"
            ? "تعذّر إتمام التحقق الأمني. يرجى المحاولة مرة أخرى."
            : "Verification failed. Please try again.",
        );
      } else if (res.status === 409) {
        setServerError(
          locale === "ar" ? "تم رصد طلب مكرر خلال فترة قصيرة." : "Duplicate submission detected.",
        );
      } else if (res.status === 400) {
        setServerError(
          locale === "ar"
            ? "يرجى التحقق من حقول النموذج والمحاولة مرة أخرى."
            : "Please check the form fields and try again.",
        );
      } else {
        setServerError(
          body.error ?? (locale === "ar" ? "تعذر إرسال الطلب." : "Submission failed."),
        );
      }
      setStatus("error");
    } catch {
      setServerError(
        locale === "ar"
          ? "خطأ في الاتصال بالشبكة. يرجى المحاولة مرة أخرى."
          : "Network error. Please try again.",
      );
      setStatus("error");
    }
  }
  const types = [
    ["website", "Website", "موقع إلكتروني"],
    ["dashboard", "Dashboard", "لوحة تحكم"],
    ["mvp", "MVP", "منتج أولي"],
    ["crm", "CRM", "إدارة العملاء"],
    ["automation", "Automation", "أتمتة"],
    ["brand", "Personal brand", "علامة شخصية"],
    ["web-product-engineering", "Web & Product Engineering", "هندسة الويب والمنتجات"],
    ["business-process-automation", "Business Process Automation", "أتمتة عمليات الأعمال"],
    ["digital-operations-growth", "Digital Operations & Growth", "العمليات الرقمية والنمو"],
  ] as const;
  const errorText = (key: keyof ContactErrors) =>
    key === "full_name"
      ? l.nameError
      : key === "email"
        ? l.emailError
        : key === "message"
          ? l.messageError
          : l.consentError;
  const field = (
    key: "full_name" | "email" | "phone" | "company" | "attachment_url" | "referral_source",
    optional = false,
  ) => (
    <div key={key} className="form-field">
      <Label htmlFor={`contact-${key}`}>
        {l[key]}
        {optional && <span className="ms-2 font-normal text-muted-foreground">({l.optional})</span>}
      </Label>
      <Input
        id={`contact-${key}`}
        name={key}
        type={
          key === "email"
            ? "email"
            : key === "phone"
              ? "tel"
              : key === "attachment_url"
                ? "url"
                : "text"
        }
        dir={["email", "phone", "attachment_url"].includes(key) ? "ltr" : undefined}
        autoComplete={
          key === "full_name"
            ? "name"
            : key === "email"
              ? "email"
              : key === "company"
                ? "organization"
                : key === "phone"
                  ? "tel"
                  : "off"
        }
        maxLength={key === "full_name" ? 200 : undefined}
        aria-invalid={Boolean(errors[key as keyof ContactErrors])}
        aria-describedby={errors[key as keyof ContactErrors] ? `error-${key}` : undefined}
      />
      {errors[key as keyof ContactErrors] && (
        <p id={`error-${key}`} className="text-xs text-destructive">
          {errorText(key as keyof ContactErrors)}
        </p>
      )}
    </div>
  );
  return (
    <form onSubmit={submit} noValidate className="contact-form">
      <div className="grid gap-6 md:grid-cols-2">
        {field("full_name")}
        {field("email")}
        {field("company", true)}
        {field("phone", true)}
        <div className="form-field">
          <Label htmlFor="contact-project_type">{l.project_type}</Label>
          <Select name="project_type" value={project} onValueChange={setProject}>
            <SelectTrigger id="contact-project_type">
              <SelectValue placeholder={l.choose} />
            </SelectTrigger>
            <SelectContent>
              {types.map(([value, en, ar]) => (
                <SelectItem value={value} key={value}>
                  {locale === "ar" ? ar : en}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="form-field">
          <Label htmlFor="contact-solution_interest">
            {l.solution_interest}
            <span className="ms-2 font-normal text-muted-foreground">({l.optional})</span>
          </Label>
          <Select
            name="solution_interest"
            value={solution || "none"}
            onValueChange={(v) => setSolution(v === "none" ? "" : v)}
          >
            <SelectTrigger id="contact-solution_interest">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">{l.none}</SelectItem>
              {(solutionsQ.data && solutionsQ.data.length > 0 ? solutionsQ.data : solutions).map(
                (row) => (
                  <SelectItem key={row.slug} value={row.slug}>
                    {localizedField(row as unknown as Record<string, unknown>, "title", locale)}
                  </SelectItem>
                ),
              )}
            </SelectContent>
          </Select>
        </div>
      </div>
      <details className="my-6 border-y py-4">
        <summary className="cursor-pointer text-sm text-muted-foreground">
          {l.details} · {l.optional}
        </summary>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div className="form-field">
            <Label htmlFor="contact-budget_range">{l.budget_range}</Label>
            <Input id="contact-budget_range" name="budget_range" />
          </div>
          <div className="form-field">
            <Label htmlFor="contact-timeline">{l.timeline}</Label>
            <Input id="contact-timeline" name="timeline" />
          </div>
          {field("referral_source", true)}
          {field("attachment_url", true)}
        </div>
        <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <Paperclip className="size-3" />{" "}
          {locale === "ar"
            ? "رابط خارجي فقط · الحد الأقصى للمرفقات 10 ميجابايت"
            : "External link only · 10 MB file upload limit"}
        </p>
      </details>
      <div className="form-field">
        <Label htmlFor="contact-message">{l.message}</Label>
        <Textarea
          id="contact-message"
          name="message"
          rows={5}
          maxLength={5000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? "error-message" : undefined}
        />
        {errors.message && (
          <p id="error-message" className="text-xs text-destructive">
            {l.messageError}
          </p>
        )}
      </div>
      <div ref={turnstileRef} className="my-4" aria-label={l.verify} />
      <div className="form-field">
        <Label htmlFor="contact-attachment">
          {l.attachment_url}{" "}
          <span className="ms-2 font-normal text-muted-foreground">({l.optional})</span>
        </Label>
        <Input
          id="contact-attachment"
          type="file"
          accept={ATTACHMENT_MIME_TYPES.join(",")}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            if (file.size > ATTACHMENT_MAX_BYTES) {
              setServerError(
                locale === "ar"
                  ? "حجم المرفق يتجاوز الحد المسموح (10 ميغابايت)."
                  : "Attachment too large (max 10 MB).",
              );
              return;
            }
            if (!(ATTACHMENT_MIME_TYPES as readonly string[]).includes(file.type)) {
              setServerError(
                locale === "ar" ? "صيغة الملف غير مدعومة." : "Unsupported attachment file type.",
              );
              return;
            }
            const res = await fetch("/api/public/contact-form-submit", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "request-upload-url",
                filename: file.name,
                content_type: file.type,
                size: file.size,
              }),
            });
            if (!res.ok) {
              setServerError(locale === "ar" ? "فشل رفع المرفق." : "Attachment upload failed.");
              return;
            }
            const data = (await res.json()) as { attachment_key: string; upload_url: string };
            const put = await fetch(data.upload_url, {
              method: "PUT",
              body: file,
              headers: { "Content-Type": file.type },
            });
            if (!put.ok) {
              setServerError(locale === "ar" ? "فشل رفع المرفق." : "Attachment upload failed.");
              return;
            }
            setAttachmentKey(data.attachment_key);
          }}
        />
      </div>
      <input type="hidden" name="source_locale" value={locale} />
      <input
        type="text"
        name="honeypot"
        tabIndex={-1}
        aria-hidden="true"
        autoComplete="off"
        className="honeypot"
      />
      {!env.turnstileSiteKey && (
        <div className="my-6 flex items-center gap-3 border-y py-4 text-sm text-muted-foreground">
          <ShieldCheck className="size-5 text-primary" />
          <div>
            <p>{l.verify}</p>
            <p className="mt-1 text-xs">{l.verification}</p>
          </div>
        </div>
      )}
      <div className="flex items-start gap-3">
        <Checkbox
          id="contact-consent"
          checked={consent}
          onCheckedChange={(v) => setConsent(v === true)}
          aria-invalid={Boolean(errors.consent)}
          aria-describedby={errors.consent ? "error-consent" : undefined}
        />
        <Label htmlFor="contact-consent" className="text-xs leading-relaxed text-muted-foreground">
          {l.consent}{" "}
          <Link to="/privacy" className="text-primary underline">
            {l.privacy}
          </Link>
        </Label>
      </div>
      {errors.consent && (
        <p id="error-consent" className="mt-2 text-xs text-destructive">
          {l.consentError}
        </p>
      )}
      <Button type="submit" className="mt-7" disabled={status === "sending"}>
        {l.send}
        <ArrowUpRight className="rtl:rotate-180" />
      </Button>
      <div aria-live="polite">
        {status === "success" && (
          <p role="status" className="mt-4 text-sm text-emerald-700 dark:text-emerald-400">
            {locale === "ar"
              ? "تم استلام استفسارك بنجاح — سيتواصل معك فريقنا خلال 24 ساعة."
              : "Your inquiry was received — our team will reply within 24 hours."}
          </p>
        )}
        {status === "error" && serverError && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {serverError}
          </p>
        )}
      </div>
      {(() => {
        const live = channelsQ.data as typeof siteSettings.contact_channels | undefined;
        const links = contactLinks(live ?? siteSettings.contact_channels);
        return links.length > 0 ? (
          <div className="mt-6 flex flex-wrap gap-5">
            {links.map((link) => (
              <a key={link.href} href={link.href} className="text-sm text-primary underline">
                {link.name}
              </a>
            ))}
          </div>
        ) : null;
      })()}
    </form>
  );
}
