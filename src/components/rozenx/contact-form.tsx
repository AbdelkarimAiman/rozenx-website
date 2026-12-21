import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, ShieldCheck, Paperclip, X, Loader2, CheckCircle2 } from "lucide-react";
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
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          callback: (t: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
        },
      ) => string;
      reset?: (widgetId?: string) => void;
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
    attachment: "Attach file",
    attachmentHint: "PDF, PNG, JPG, WEBP, or ZIP · Max 10 MB",
    attachmentUploading: "Uploading file...",
    attachmentUploaded: "Uploaded:",
    attachmentRemove: "Remove",
    attachmentTooLarge: "Attachment exceeds the 10 MB limit.",
    attachmentUnsupported: "Unsupported file format. Allowed: PDF, PNG, JPG, WEBP, or ZIP.",
    attachmentFailed: "Could not upload attachment. Please try again.",
    referral_source: "How did you find us?",
    optional: "Optional",
    choose: "Select an option",
    send: "Send inquiry",
    sending: "Sending...",
    verify: "Verify you’re human",
    verifyRequired: "Please complete the security verification before submitting.",
    consent: "By submitting, you agree to our",
    privacy: "Privacy Policy",
    nameError: "Name must be between 2 and 200 characters",
    emailError: "Please enter a valid email",
    messageError: "Message is required (maximum 5,000 characters)",
    consentError: "Please agree to the Privacy Policy",
    verification: "Security verification activates automatically with live submission.",
    details: "Project details",
    none: "No specific solution",
    successMessage: "Your inquiry was received — our team will reply within 24 hours.",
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
    attachment: "إرفاق ملف",
    attachmentHint: "PDF أو PNG أو JPG أو WEBP أو ZIP · بحد أقصى 10 ميجابايت",
    attachmentUploading: "جارٍ رفع الملف...",
    attachmentUploaded: "تم رفع الملف:",
    attachmentRemove: "إزالة",
    attachmentTooLarge: "حجم المرفق يتجاوز الحد المسموح (10 ميجابايت).",
    attachmentUnsupported:
      "صيغة الملف غير مدعومة. الصيغ المسموحة: PDF أو PNG أو JPG أو WEBP أو ZIP.",
    attachmentFailed: "تعذّر رفع المرفق. يرجى المحاولة مرة أخرى.",
    referral_source: "كيف تعرفت علينا؟",
    optional: "اختياري",
    choose: "اختر خياراً",
    send: "إرسال الاستفسار",
    sending: "جارٍ الإرسال...",
    verify: "تحقق من أنك إنسان",
    verifyRequired: "يرجى إتمام التحقق الأمني قبل إرسال الطلب.",
    consent: "بالإرسال، فإنك توافق على",
    privacy: "سياسة الخصوصية",
    nameError: "يرجى إدخال اسم بين حرفين و200 حرف",
    emailError: "يرجى إدخال بريد إلكتروني صالح",
    messageError: "يرجى كتابة تفاصيل المشروع (بحد أقصى 5000 حرف)",
    consentError: "يرجى الموافقة على سياسة الخصوصية للمتابعة",
    verification: "سيتاح التحقق الأمني عند تفعيل خدمة الإرسال.",
    details: "تفاصيل إضافية للمشروع",
    none: "لا يوجد حل محدد",
    successMessage: "تم استلام استفسارك بنجاح — سيتواصل معك فريقنا خلال 24 ساعة.",
  },
};

const fieldNames = {
  en: {
    full_name: "full name",
    email: "email address",
    message: "project message",
    phone: "phone",
    company: "company",
    attachment_key: "attachment",
    turnstile_token: "security verification",
    budget_range: "budget",
    timeline: "timeline",
    referral_source: "referral source",
  } as Record<string, string>,
  ar: {
    full_name: "الاسم الكامل",
    email: "البريد الإلكتروني",
    message: "تفاصيل المشروع",
    phone: "رقم الهاتف",
    company: "الشركة",
    attachment_key: "المرفق",
    turnstile_token: "التحقق الأمني",
    budget_range: "الميزانية التقديرية",
    timeline: "المدة المستهدفة",
    referral_source: "مصدر التعرف علينا",
  } as Record<string, string>,
};

function mapServerError(
  status: number,
  body: { error?: string; fields?: string[] },
  locale: "en" | "ar",
): string {
  const code = body.error ?? "";
  if (status === 429 || code === "rate_limited") {
    return locale === "ar"
      ? "تم تجاوز عدد الطلبات المسموح به. يرجى المحاولة بعد قليل."
      : "Too many requests. Please try again later.";
  }
  if (status === 403 || code === "turnstile_failed") {
    return locale === "ar"
      ? "تعذّر إتمام التحقق الأمني. يرجى إعادة المحاولة وتأكيد التحقق."
      : "Security verification failed. Please complete the check and try again.";
  }
  if (status === 503 || code === "turnstile_not_configured") {
    return locale === "ar"
      ? "خدمة التحقق الأمني غير مفعّلة مؤقتاً. يرجى المحاولة لاحقاً أو مراسلتنا مباشرة."
      : "Security verification is temporarily unavailable. Please try again later or reach us directly.";
  }
  if (status === 409 || code === "duplicate_token") {
    return locale === "ar"
      ? "انتهت صلاحية رمز التحقق أو سبق استخدامه. يرجى إعادة التحقق والمحاولة مرة أخرى."
      : "This verification token was already used or expired. Please verify again and retry.";
  }
  if (status === 413 || code === "attachment_too_large") {
    return labels[locale].attachmentTooLarge;
  }
  if (status === 415 || code === "attachment_unsupported_type") {
    return labels[locale].attachmentUnsupported;
  }
  if (code === "attachment_invalid" || code === "upload_url_failed") {
    return labels[locale].attachmentFailed;
  }
  if (status === 400 || code === "validation_failed") {
    const names = (body.fields ?? [])
      .map((f) => fieldNames[locale][f])
      .filter((v): v is string => Boolean(v));
    if (names.length > 0) {
      return locale === "ar"
        ? `يرجى التحقق من الحقول التالية والمحاولة مرة أخرى: ${names.join("، ")}.`
        : `Please review the following fields and try again: ${names.join(", ")}.`;
    }
    return locale === "ar"
      ? "يرجى التحقق من حقول النموذج والمحاولة مرة أخرى."
      : "Please check the form fields and try again.";
  }
  if (code === "server_error" || code === "submit_failed") {
    return locale === "ar"
      ? "تعذّر حفظ طلبك بسبب خطأ مؤقت في الخادم. يرجى المحاولة مرة أخرى بعد لحظات."
      : "We could not save your inquiry due to a temporary server issue. Please try again shortly.";
  }
  return locale === "ar"
    ? "تعذر إرسال الطلب. يرجى المحاولة مرة أخرى."
    : "Submission failed. Please try again.";
}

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
  const [turnstileError, setTurnstileError] = useState<string | null>(null);
  const [attachmentKey, setAttachmentKey] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [attachmentStatus, setAttachmentStatus] = useState<
    "idle" | "uploading" | "uploaded" | "error"
  >("idle");
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const channelsQ = useSiteSettings("contact_channels");
  const solutionsQ = useSolutions();
  const turnstileRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | undefined>(undefined);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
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
      if (window.turnstile && turnstileRef.current && widgetIdRef.current === undefined) {
        widgetIdRef.current = window.turnstile.render(turnstileRef.current, {
          sitekey: env.turnstileSiteKey,
          callback: (t: string) => {
            setTurnstileToken(t);
            setTurnstileError(null);
          },
          "expired-callback": () => setTurnstileToken(""),
          "error-callback": () => setTurnstileToken(""),
        });
      }
    };
    if (window.turnstile) render();
    else {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[src="https://challenges.cloudflare.com/turnstile/v0/api.js"]',
      );
      if (existing) {
        existing.addEventListener("load", render, { once: true });
      } else {
        const s = document.createElement("script");
        s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
        s.async = true;
        s.onload = render;
        document.head.appendChild(s);
      }
    }
  }, []);

  function resetTurnstile() {
    setTurnstileToken("");
    if (window.turnstile?.reset && widgetIdRef.current !== undefined) {
      window.turnstile.reset(widgetIdRef.current);
    }
  }

  function clearAttachment() {
    setAttachmentKey("");
    setAttachmentName("");
    setAttachmentStatus("idle");
    setAttachmentError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleFileChange(file: File | undefined) {
    if (!file) {
      clearAttachment();
      return;
    }
    setAttachmentError(null);
    setAttachmentKey("");
    setAttachmentName("");
    if (file.size > ATTACHMENT_MAX_BYTES) {
      setAttachmentStatus("error");
      setAttachmentError(l.attachmentTooLarge);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    if (!(ATTACHMENT_MIME_TYPES as readonly string[]).includes(file.type)) {
      setAttachmentStatus("error");
      setAttachmentError(l.attachmentUnsupported);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setAttachmentStatus("uploading");
    try {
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
        const body = (await res.json().catch(() => ({}))) as { error?: string; fields?: string[] };
        setAttachmentStatus("error");
        setAttachmentError(
          res.status === 413
            ? l.attachmentTooLarge
            : res.status === 415
              ? l.attachmentUnsupported
              : mapServerError(res.status, body, locale) || l.attachmentFailed,
        );
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }
      const data = (await res.json()) as { attachment_key: string; upload_url: string };
      const put = await fetch(data.upload_url, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type },
      });
      if (!put.ok) {
        setAttachmentStatus("error");
        setAttachmentError(l.attachmentFailed);
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }
      setAttachmentKey(data.attachment_key);
      setAttachmentName(file.name);
      setAttachmentStatus("uploaded");
    } catch {
      setAttachmentStatus("error");
      setAttachmentError(l.attachmentFailed);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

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
      message,
      source_locale: locale,
      attachment_key: attachmentKey || undefined,
      turnstile_token: turnstileToken,
      honeypot: String(data.get("honeypot") ?? ""),
    };

    const parsed = inquirySubmissionSchema.safeParse(payload);
    const nextErrors: ContactErrors = {};
    let missingTurnstile = false;

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const k = String(issue.path[0] ?? "");
        if (k === "full_name" || k === "email" || k === "message") {
          nextErrors[k as keyof ContactErrors] = k;
        }
        if (k === "turnstile_token") {
          missingTurnstile = true;
        }
      }
    }
    if (!consent) {
      nextErrors.consent = "consent";
    }

    setErrors(nextErrors);
    setTurnstileError(missingTurnstile ? l.verifyRequired : null);
    setServerError(null);

    if (Object.keys(nextErrors).length > 0 || missingTurnstile) {
      setStatus("idle");
      return;
    }

    setStatus("sending");
    try {
      const res = await fetch("/api/public/contact-form-submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 202) {
        setStatus("success");
        setErrors({});
        setTurnstileError(null);
        form.reset();
        setProject("");
        setSolution("");
        setMessage("");
        setConsent(false);
        clearAttachment();
        resetTurnstile();
        return;
      }
      const body = (await res.json().catch(() => ({}))) as { error?: string; fields?: string[] };
      if (res.status === 403 || res.status === 409) {
        resetTurnstile();
      }
      setServerError(mapServerError(res.status, body, locale));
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

  const clearFieldError = (key: keyof ContactErrors) => {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  const field = (
    key: "full_name" | "email" | "phone" | "company" | "referral_source",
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
        type={key === "email" ? "email" : key === "phone" ? "tel" : "text"}
        dir={["email", "phone"].includes(key) ? "ltr" : undefined}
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
        onChange={key === "full_name" || key === "email" ? () => clearFieldError(key) : undefined}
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
          <div className="md:col-span-2">{field("referral_source", true)}</div>
        </div>
      </details>

      <div className="form-field">
        <Label htmlFor="contact-message">{l.message}</Label>
        <Textarea
          id="contact-message"
          name="message"
          rows={5}
          maxLength={5000}
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            if (e.target.value.trim()) clearFieldError("message");
          }}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? "error-message" : undefined}
        />
        {errors.message && (
          <p id="error-message" className="text-xs text-destructive">
            {l.messageError}
          </p>
        )}
      </div>

      <div className="form-field mt-6">
        <Label htmlFor="contact-attachment">
          {l.attachment}{" "}
          <span className="ms-2 font-normal text-muted-foreground">({l.optional})</span>
        </Label>
        <Input
          ref={fileInputRef}
          id="contact-attachment"
          type="file"
          accept={ATTACHMENT_MIME_TYPES.join(",")}
          disabled={attachmentStatus === "uploading"}
          aria-describedby="hint-attachment"
          onChange={(e) => void handleFileChange(e.target.files?.[0])}
        />
        <p
          id="hint-attachment"
          className="mt-1.5 flex items-center gap-2 text-xs text-muted-foreground"
        >
          <Paperclip className="size-3 shrink-0" aria-hidden="true" />
          {l.attachmentHint}
        </p>
        {attachmentStatus === "uploading" && (
          <p role="status" className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            {l.attachmentUploading}
          </p>
        )}
        {attachmentStatus === "uploaded" && attachmentName && (
          <div className="mt-2 flex items-center justify-between gap-3 rounded-md border bg-muted/40 px-3 py-2 text-xs">
            <span className="flex min-w-0 items-center gap-2 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {l.attachmentUploaded} {attachmentName}
              </span>
            </span>
            <button
              type="button"
              onClick={clearAttachment}
              className="inline-flex shrink-0 items-center gap-1 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" aria-hidden="true" />
              {l.attachmentRemove}
            </button>
          </div>
        )}
        {attachmentStatus === "error" && attachmentError && (
          <p role="alert" className="mt-2 text-xs text-destructive">
            {attachmentError}
          </p>
        )}
      </div>

      <div ref={turnstileRef} className="my-4" aria-label={l.verify} />
      {turnstileError && (
        <p role="alert" className="mb-4 text-xs text-destructive">
          {turnstileError}
        </p>
      )}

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
          <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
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
          onCheckedChange={(v) => {
            const checked = v === true;
            setConsent(checked);
            if (checked) clearFieldError("consent");
          }}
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

      <Button
        type="submit"
        className="mt-7"
        disabled={status === "sending" || attachmentStatus === "uploading"}
      >
        {status === "sending" ? l.sending : l.send}
        <ArrowUpRight className="rtl:rotate-180" />
      </Button>

      <div aria-live="polite">
        {status === "success" && (
          <p role="status" className="mt-4 text-sm text-emerald-700 dark:text-emerald-400">
            {l.successMessage}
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
