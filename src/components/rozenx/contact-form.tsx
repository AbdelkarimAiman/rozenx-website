import { useEffect, useState, type FormEvent } from "react";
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
import { solutions, localizedField, contactLinks } from "@/lib/site-content";
import { validateContact, type ContactErrors } from "@/lib/contact-validation";
const labels = {
  en: {
    full_name: "Full name",
    email: "Email address",
    phone: "Phone",
    company: "Company",
    project_type: "Project type",
    solution_interest: "Solution interest",
    budget_range: "Budget range",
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
    verification: "Verification will be available with secure submission.",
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
    budget_range: "الميزانية",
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
    nameError: "يجب أن يكون الاسم بين حرفين و200 حرف",
    emailError: "يرجى إدخال بريد إلكتروني صالح",
    messageError: "الرسالة مطلوبة (بحد أقصى 5000 حرف)",
    consentError: "يرجى الموافقة على سياسة الخصوصية",
    unavailable: "الإرسال الآمن غير متاح بعد. لم يتم إرسال استفسارك.",
    verification: "سيكون التحقق متاحاً مع الإرسال الآمن.",
    details: "تفاصيل المشروع",
    none: "لا يوجد حل محدد",
  },
};
export function ContactForm({
  projectType = "",
  solutionInterest = "",
}: {
  projectType?: string;
  solutionInterest?: string;
}) {
  const { locale } = usePreferences();
  const l = labels[locale];
  const [project, setProject] = useState(projectType);
  const [solution, setSolution] = useState(solutionInterest);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<ContactErrors>({});
  const [status, setStatus] = useState(false);
  useEffect(() => {
    setProject(projectType);
    setSolution(solutionInterest);
  }, [projectType, solutionInterest]);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const result = validateContact({
      full_name: String(data.get("full_name") ?? ""),
      email: String(data.get("email") ?? ""),
      message: String(data.get("message") ?? ""),
      consent,
    });
    setErrors(result);
    setStatus(Object.keys(result).length === 0);
    if (Object.keys(result).length) {
      const field = Object.keys(result)[0];
      if (field) document.getElementById(`contact-${field}`)?.focus();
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
              {solutions.map((row) => (
                <SelectItem key={row.slug} value={row.slug}>
                  {localizedField(row, "title", locale)}
                </SelectItem>
              ))}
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
            ? "رابط فقط · حد المرفق 10 ميغابايت"
            : "Link only · 10 MB attachment limit"}
        </p>
      </details>
      <div className="form-field">
        <Label htmlFor="contact-message">{l.message}</Label>
        <Textarea
          id="contact-message"
          name="message"
          rows={5}
          maxLength={5000}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? "error-message" : undefined}
        />
        {errors.message && (
          <p id="error-message" className="text-xs text-destructive">
            {l.messageError}
          </p>
        )}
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
      <div className="my-6 flex items-center gap-3 border-y py-4 text-sm text-muted-foreground">
        <ShieldCheck className="size-5 text-primary" />
        <div>
          <p>{l.verify}</p>
          <p className="mt-1 text-xs">{l.verification}</p>
        </div>
      </div>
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
      <Button type="submit" className="mt-7">
        {l.send}
        <ArrowUpRight className="rtl:rotate-180" />
      </Button>
      {status && (
        <p role="status" className="mt-4 text-sm text-muted-foreground">
          {l.unavailable}
        </p>
      )}
      {contactLinks().length > 0 && (
        <div className="mt-6 flex flex-wrap gap-5">
          {contactLinks().map((link) => (
            <a key={link.href} href={link.href} className="text-sm text-primary underline">
              {link.name}
            </a>
          ))}
        </div>
      )}
    </form>
  );
}
