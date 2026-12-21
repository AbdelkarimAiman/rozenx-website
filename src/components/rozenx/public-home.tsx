import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  lazy,
  Suspense,
  Component,
  type ReactNode,
} from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Reveal } from "./reveal";
import { PortfolioDetailModal } from "./portfolio-modal";
import { localizePortfolioTag } from "@/lib/portfolio-showcase";
import { m, useReducedMotion, useScroll, useTransform } from "framer-motion";
import {
  ArrowUpRight,
  ArrowDown,
  Code2,
  Workflow,
  ChartNoAxesCombined,
  LayoutDashboard,
  Rocket,
  Users,
  Languages,
  Fingerprint,
  Asterisk,
  Check,
  FolderOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import { usePreferences } from "./provider";
import { ContactForm } from "./contact-form";
import { HeroBackground } from "./hero-background";
class SolutionBuilderBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    if (this.state.failed) {
      return (
        <div className="flex h-40 items-center justify-center rounded-xl bg-muted px-4 text-center text-sm text-muted-foreground">
          Could not load the solution builder. Please refresh the page.
        </div>
      );
    }
    return this.props.children;
  }
}
const SolutionBuilder = lazy(() => import("./solution-builder"));
import {
  siteSettings,
  services,
  solutions,
  publicOfferings,
  localizedField,
  normalizeOffering,
  visibleSection,
  copy,
  type Offering,
} from "@/lib/site-content";
import { useServices } from "@/queries/use-services";
import { useSolutions } from "@/queries/use-solutions";
import { useProcessSteps } from "@/queries/use-process";
import { useFaqs } from "@/queries/use-faqs";
import { usePortfolio } from "@/queries/use-portfolio";
import { useSectionsVisibility } from "@/queries/use-sections-visibility";
import { useSiteSettings } from "@/queries/use-site-settings";
import { isSafeHref } from "@/lib/admin/url-validation";
const icons = [LayoutDashboard, Rocket, Users, Languages, Workflow, Fingerprint];
export function OfferingCard({
  row,
  kind,
  index = 0,
}: {
  row: Offering;
  kind: "service" | "solution";
  index?: number;
}) {
  const { locale, reduced } = usePreferences();
  const osReduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [coarsePointer, setCoarsePointer] = useState(false);
  useEffect(() => {
    setMounted(true);
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(pointer: coarse)");
    const update = () => setCoarsePointer(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const disableMotion = mounted && (reduced || Boolean(osReduced) || coarsePointer);
  const c = copy[locale];
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, sx: 50, sy: 50, active: false });
  const Icon =
    kind === "service"
      ? ([Code2, Workflow, ChartNoAxesCombined][index % 3] ?? Code2)
      : (icons[index % 6] ?? LayoutDashboard);

  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    // No tilt state, spotlight vars, or .is-tilting when motion is disabled
    // (reduced motion or coarse pointer). Hard early return.
    if (disableMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: Number(((0.5 - ny) * 10).toFixed(2)),
      ry: Number(((nx - 0.5) * 12).toFixed(2)),
      sx: Math.round(nx * 100),
      sy: Math.round(ny * 100),
      active: true,
    });
  };

  const resetTilt = () => {
    if (!tilt.active) return;
    setTilt((prev) => ({ ...prev, rx: 0, ry: 0, active: false }));
  };

  return (
    <m.article
      className={`offering-card h-full ${kind === "solution" ? "solution-card" : ""}${tilt.active && !disableMotion ? " is-tilting" : ""}`}
      onPointerMove={onPointerMove}
      onPointerLeave={resetTilt}
      onPointerCancel={resetTilt}
      animate={
        disableMotion
          ? { rotateX: 0, rotateY: 0, scale: 1 }
          : {
              transformPerspective: 900,
              rotateX: tilt.rx,
              rotateY: tilt.ry,
              scale: tilt.active ? 1.015 : 1,
            }
      }
      transition={{ type: "spring", stiffness: 280, damping: 22 }}
      style={{
        transformStyle: "preserve-3d",
        ...(disableMotion
          ? {}
          : {
              ["--spotlight-x" as string]: `${tilt.sx}%`,
              ["--spotlight-y" as string]: `${tilt.sy}%`,
            }),
      }}
    >
      <div className="flex items-center justify-between">
        <span
          className="offering-icon"
          style={disableMotion ? undefined : { transform: "translateZ(28px)" }}
        >
          <Icon className="size-5" />
        </span>
        {kind === "solution" && <span className="concept-label">{c.concept}</span>}
      </div>
      <h3
        className="mt-7 text-xl font-semibold leading-snug"
        style={disableMotion ? undefined : { transform: "translateZ(18px)" }}
      >
        {localizedField(row, "title", locale)}
      </h3>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        {localizedField(row, "summary", locale) || localizedField(row, "pitch", locale)}
      </p>
      {kind === "service" && (
        <ul className="offering-list">
          {(locale === "ar" ? row.highlights_ar : row.highlights_en)?.map((h) => (
            <li key={h}>
              <Check className="size-4 shrink-0 text-primary" />
              {h}
            </li>
          ))}
        </ul>
      )}
      {kind === "solution" && (
        <div className="mt-5 flex flex-wrap gap-2">
          {(locale === "ar" ? row.highlights_ar : row.highlights_en)?.map((h) => (
            <span key={h} className="highlight-tag">
              {h}
            </span>
          ))}
        </div>
      )}
      <Link
        to={kind === "service" ? "/services/$slug" : "/solutions/$slug"}
        params={{ slug: row.slug }}
        className="card-link"
        style={disableMotion ? undefined : { transform: "translateZ(12px)" }}
      >
        {kind === "service" ? c.learn : c.request}
        <ArrowUpRight className="size-4 rtl:rotate-180" />
      </Link>
    </m.article>
  );
}
function SectionHeading({ number, title, sub }: { number: string; title: string; sub?: string }) {
  return (
    <div className="mb-10">
      <p className="section-label mb-4">{number} / RoZenX</p>
      <h2 className="section-title">{title}</h2>
      {sub && <p className="section-intro">{sub}</p>}
    </div>
  );
}
export function PublicHome({
  projectType,
  solutionInterest,
}: {
  projectType?: string;
  solutionInterest?: string;
}) {
  const { t } = useTranslation();
  const { locale, reduced } = usePreferences();
  const [builderMsg, setBuilderMsg] = useState("");
  const [builderSolution, setBuilderSolution] = useState("");
  const [builderProject, setBuilderProject] = useState("");
  const [selectedPortfolio, setSelectedPortfolio] = useState<Record<string, unknown> | null>(null);
  const c = copy[locale];
  const heroSettingsQ = useSiteSettings("hero");
  const rawHero = { ...siteSettings.hero, ...(heroSettingsQ.data as object | undefined) };
  const hero = {
    ...rawHero,
    title_dark_en:
      typeof rawHero.title_dark_en === "string" && rawHero.title_dark_en.trim()
        ? rawHero.title_dark_en
        : siteSettings.hero.title_dark_en,
    title_dark_ar:
      typeof rawHero.title_dark_ar === "string" && rawHero.title_dark_ar.trim()
        ? rawHero.title_dark_ar
        : siteSettings.hero.title_dark_ar,
    image_url:
      typeof rawHero.image_url === "string" &&
      rawHero.image_url.trim() &&
      !rawHero.image_url.startsWith("/__l5e/")
        ? rawHero.image_url
        : siteSettings.hero.image_url,
  };
  const servicesQ = useServices();
  const solutionsQ = useSolutions();
  const processQ = useProcessSteps();
  const faqsQ = useFaqs();
  const portfolioQ = usePortfolio();
  const visibilityQ = useSectionsVisibility();
  const liveVisibility: Record<string, boolean> | undefined =
    visibilityQ.data && visibilityQ.data.length > 0
      ? Object.fromEntries(
          (visibilityQ.data as { section_id: string; is_visible: boolean }[]).map((r) => [
            r.section_id,
            r.is_visible,
          ]),
        )
      : undefined;
  const isVisible = (id: string) =>
    liveVisibility ? liveVisibility[id] !== false : visibleSection(id);
  const liveServices: Offering[] =
    servicesQ.data != null
      ? (servicesQ.data as Record<string, unknown>[]).map((r) => normalizeOffering(r, "service"))
      : publicOfferings(services);
  const liveSolutions: Offering[] =
    solutionsQ.data != null
      ? (solutionsQ.data as Record<string, unknown>[]).map((r) => normalizeOffering(r, "solution"))
      : publicOfferings(solutions);
  const liveProcess =
    processQ.data && processQ.data.length > 0
      ? (processQ.data as Record<string, unknown>[]).map((r) => ({
          title: localizedField(r, "title", locale),
          description: localizedField(r, "description", locale),
          step_number: typeof r["step_number"] === "number" ? (r["step_number"] as number) : null,
        }))
      : c.steps.map((title, i) => ({
          title,
          description: c.stepText[i] ?? "",
          step_number: i + 1,
        }));
  const liveFaqs =
    faqsQ.data && faqsQ.data.length > 0
      ? (faqsQ.data as Record<string, unknown>[]).map((r) => [
          localizedField(r, "question", locale),
          localizedField(r, "answer", locale),
        ])
      : c.faq;
  const livePortfolio =
    portfolioQ.data != null ? (portfolioQ.data as Record<string, unknown>[]) : [];
  const heroRef = useRef<HTMLElement>(null);
  const heroOsReduced = useReducedMotion();
  const [heroMounted, setHeroMounted] = useState(false);
  useEffect(() => {
    setHeroMounted(true);
  }, []);
  const heroProgress = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  }).scrollYProgress;
  const heroY = useTransform(heroProgress, [0, 1], [0, 56]);
  const heroRotateX = useTransform(heroProgress, [0, 1], [0, 5]);
  const heroRotateYUp = useTransform(heroProgress, [0, 1], [0, -8]);
  const heroRotateYDown = useTransform(heroProgress, [0, 1], [0, 8]);
  const heroScale = useTransform(heroProgress, [0, 1], [1, 1.045]);
  const heroDecorOpacity = useTransform(heroProgress, [0, 1], [1, 0.35]);
  const heroDisableMotion = heroMounted && (reduced || Boolean(heroOsReduced));
  const heroLayerStyle = heroDisableMotion
    ? undefined
    : {
        y: heroY,
        rotateX: heroRotateX,
        rotateY: locale === "ar" ? heroRotateYDown : heroRotateYUp,
        scale: heroScale,
        opacity: heroDecorOpacity,
        transformPerspective: 1000,
      };
  return (
    <main id="main" tabIndex={-1}>
      {isVisible("hero") && (
        <section id="hero" className="public-hero" ref={heroRef}>
          <img
            className="hero-photo"
            src={hero.image_url}
            width={1200}
            height={800}
            alt=""
            aria-hidden="true"
            fetchPriority="high"
            onError={(e) => {
              if (e.currentTarget.src !== window.location.origin + siteSettings.hero.image_url) {
                e.currentTarget.src = siteSettings.hero.image_url;
              }
            }}
          />
          <m.div
            className="hero-decor-layer"
            {...(heroLayerStyle ? { style: heroLayerStyle } : {})}
            aria-hidden="true"
          >
            <HeroBackground progress={heroDisableMotion ? undefined : heroProgress} />
          </m.div>
          <div className="hero-photo-overlay" />
          <div className="site-container public-hero-inner">
            <p className="section-label flex items-center gap-2">
              <Asterisk className="size-4" />
              {localizedField(hero, "eyebrow", locale)}
            </p>
            <h1 className="public-hero-title">
              <span className="dark:hidden">{localizedField(hero, "title", locale)}</span>
              <span className="hidden dark:inline">
                {localizedField(hero, "title_dark", locale)}
              </span>
            </h1>
            <p className="public-hero-copy">{localizedField(hero, "sub", locale)}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild>
                <a href={isSafeHref(hero.cta_primary_href) ? hero.cta_primary_href : "/#contact"}>
                  {localizedField(hero, "cta_primary", locale)}
                  <ArrowUpRight className="rtl:rotate-180" />
                </a>
              </Button>
              <Button variant="outline" asChild>
                <a
                  href={
                    isSafeHref(hero.cta_secondary_href) ? hero.cta_secondary_href : "/#solutions"
                  }
                >
                  {localizedField(hero, "cta_secondary", locale)}
                </a>
              </Button>
            </div>
            <p className="hero-trust">
              <Check className="size-4 text-[var(--primary-text)]" />
              {localizedField(hero, "trust_line", locale)}
            </p>
            <a
              href="#services"
              className="hero-scroll"
              aria-label={locale === "ar" ? "انتقل إلى الخدمات" : "Scroll to services"}
            >
              <ArrowDown className="size-4" />
            </a>
          </div>
        </section>
      )}
      {isVisible("services") && (
        <section id="services" className="section-band scroll-mt-28">
          <div className="site-container">
            <Reveal>
              <SectionHeading number="01" title={t("services")} sub={c.servicesIntro} />
            </Reveal>
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {liveServices.map((row, i) => (
                <Reveal key={row.slug} index={i} depth="card" className="h-full">
                  <OfferingCard row={row} index={i} kind="service" />
                </Reveal>
              ))}
            </div>
            <div className="mt-14 border-t pt-12" aria-labelledby="engagement-models-heading">
              <Reveal>
                <div className="mb-8 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
                  <div>
                    <p className="section-label mb-2">RoZenX / {c.engagementTitle}</p>
                    <h3
                      id="engagement-models-heading"
                      className="scroll-mt-28 text-2xl font-semibold"
                    >
                      {c.engagementTitle}
                    </h3>
                  </div>
                  <p className="max-w-md text-sm text-muted-foreground">{c.engagementIntro}</p>
                </div>
              </Reveal>
              <div className="grid gap-4 md:grid-cols-3">
                {c.engagementModels.map((model, i) => (
                  <Reveal key={model.title} index={i} depth="card" className="h-full">
                    <div className="flex h-full flex-col rounded-xl border bg-card/70 p-6 transition-colors hover:border-primary/50">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--primary-text)]">
                          0{i + 1}
                        </span>
                      </div>
                      <h4 className="mt-3 text-lg font-semibold leading-snug">{model.title}</h4>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        {model.summary}
                      </p>
                      <ul className="mt-4 space-y-1.5 text-xs text-muted-foreground">
                        {model.highlights.map((item) => (
                          <li key={item} className="flex items-center gap-2">
                            <Check className="size-3.5 shrink-0 text-[var(--primary-text)]" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                      <Link
                        to="/"
                        hash="contact"
                        className="mt-auto inline-flex items-center gap-1.5 pt-5 text-xs font-semibold text-[var(--primary-text)] hover:underline"
                      >
                        {c.engagementCta}
                        <ArrowUpRight className="size-3.5 rtl:rotate-180" />
                      </Link>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}
      {isVisible("solutions") && (
        <section id="solutions" className="section-band solutions-band scroll-mt-28">
          <div className="site-container">
            <Reveal>
              <SectionHeading number="02" title={c.solutionsTitle} sub={c.solutionsIntro} />
            </Reveal>
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {liveSolutions.map((row, i) => (
                <Reveal key={row.slug} index={i} depth="card" className="h-full">
                  <OfferingCard row={row} index={i} kind="solution" />
                </Reveal>
              ))}
            </div>
            <Reveal delay={0.08} className="mt-10">
              <SolutionBuilderBoundary>
                <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}>
                  <SolutionBuilder
                    onBuild={(s) => {
                      setBuilderProject(s.projectType);
                      setBuilderSolution(s.solutionInterest);
                      setBuilderMsg(s.message);
                    }}
                  />
                </Suspense>
              </SolutionBuilderBoundary>
            </Reveal>
          </div>
        </section>
      )}
      {isVisible("process") && (
        <section id="process" className="section-band scroll-mt-28">
          <div className="site-container">
            <Reveal>
              <SectionHeading number="03" title={c.processTitle} />
            </Reveal>
            <ol className="process-grid">
              {liveProcess.map((step, i) => (
                <li key={step.title + i} className="process-step">
                  <Reveal index={i} depth="card">
                    <div className="step-top">
                      <span className="step-number">0{i + 1}</span>
                      <span className="step-rule" />
                    </div>
                    <h3 className="mt-5 text-lg font-semibold">{step.title}</h3>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                      {step.description}
                    </p>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}
      {isVisible("portfolio") && (
        <section id="portfolio" className="section-band scroll-mt-28">
          <div className="site-container">
            <Reveal>
              <SectionHeading number="04" title={c.portfolioTitle} />
            </Reveal>
            {portfolioQ.isLoading ? (
              <div
                aria-busy="true"
                aria-label={locale === "ar" ? "جارٍ تحميل الأعمال" : "Loading portfolio items"}
                className="grid gap-5 md:grid-cols-2"
              >
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    aria-hidden="true"
                    className="offering-card flex h-full animate-pulse flex-col"
                  >
                    <div className="mb-5 aspect-video w-full rounded-lg bg-muted" />
                    <div className="mb-3 h-5 w-36 rounded-full bg-muted" />
                    <div className="h-6 w-3/4 rounded bg-muted" />
                    <div className="mt-3 h-4 w-full rounded bg-muted" />
                    <div className="mt-2 h-4 w-5/6 rounded bg-muted" />
                    <div className="mt-5 flex gap-2">
                      <div className="h-6 w-16 rounded-full bg-muted" />
                      <div className="h-6 w-20 rounded-full bg-muted" />
                      <div className="h-6 w-14 rounded-full bg-muted" />
                    </div>
                    <div className="mt-auto pt-6">
                      <div className="h-4 w-28 rounded bg-muted" />
                    </div>
                  </div>
                ))}
              </div>
            ) : livePortfolio.length > 0 ? (
              <>
                <div className="grid gap-5 md:grid-cols-2">
                  {livePortfolio.map((item, i) => {
                    const title = localizedField(item, "title", locale);
                    const client = localizedField(item, "client", locale);
                    const summary = localizedField(item, "summary", locale);
                    const tags = Array.isArray(item["tags"]) ? (item["tags"] as string[]) : [];
                    return (
                      <Reveal
                        key={String(item["id"] ?? item["slug"] ?? i)}
                        index={i}
                        depth="card"
                        className="h-full"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedPortfolio(item)}
                          className="offering-card flex h-full w-full cursor-pointer flex-col text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                        >
                          {typeof item["cover_image_url"] === "string" &&
                          item["cover_image_url"] ? (
                            <img
                              src={item["cover_image_url"] as string}
                              width={800}
                              height={450}
                              decoding="async"
                              alt={title}
                              loading="lazy"
                              className="mb-5 aspect-video w-full rounded-lg border border-border/60 object-cover"
                            />
                          ) : null}
                          {client ? (
                            <span className="mb-2 inline-flex w-fit items-center rounded-full border border-primary/25 bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
                              {client}
                            </span>
                          ) : null}
                          <h3 className="text-lg font-semibold leading-snug">{title}</h3>
                          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                            {summary}
                          </p>
                          {tags.length > 0 ? (
                            <div className="mt-4 flex flex-wrap gap-2">
                              {tags.map((tag) => (
                                <span key={tag} className="highlight-tag">
                                  {localizePortfolioTag(tag, locale)}
                                </span>
                              ))}
                            </div>
                          ) : null}
                          <span className="card-link mt-auto pt-5">
                            {locale === "ar" ? "عرض تفاصيل المشروع" : "View case study"}
                            <ArrowUpRight className="size-4 rtl:rotate-180" aria-hidden="true" />
                          </span>
                        </button>
                      </Reveal>
                    );
                  })}
                </div>
                <PortfolioDetailModal
                  item={selectedPortfolio}
                  open={Boolean(selectedPortfolio)}
                  onOpenChange={(open) => {
                    if (!open) setSelectedPortfolio(null);
                  }}
                  onRequestSimilar={(payload) => {
                    setBuilderProject(payload.projectType);
                    setBuilderSolution(payload.solutionInterest);
                    setBuilderMsg(payload.message);
                  }}
                />
              </>
            ) : (
              <Reveal depth="card">
                <div className="portfolio-empty">
                  <span className="offering-icon mb-5">
                    <FolderOpen className="size-5" />
                  </span>
                  <p>{c.portfolioEmpty}</p>
                  <Button variant="outline" asChild className="mt-6">
                    <Link to="/" hash="contact">
                      {t("getInTouch")}
                      <ArrowUpRight className="rtl:rotate-180" />
                    </Link>
                  </Button>
                </div>
              </Reveal>
            )}
          </div>
        </section>
      )}
      {isVisible("faq") && (
        <section id="faq" className="section-band scroll-mt-28">
          <Reveal className="site-container grid gap-8 lg:grid-cols-[.8fr_1.2fr]">
            <SectionHeading number="05" title={c.faqTitle} />
            <Accordion type="single" collapsible>
              {liveFaqs.map(([q, a], i) => (
                <AccordionItem key={i} value={String(i)}>
                  <AccordionTrigger className="text-start text-base">{q}</AccordionTrigger>
                  <AccordionContent className="leading-relaxed text-muted-foreground">
                    {a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </Reveal>
        </section>
      )}
      {isVisible("contact") && (
        <section id="contact" className="section-band contact-band scroll-mt-28">
          <div className="site-container grid gap-12 lg:grid-cols-[.75fr_1.25fr]">
            <Reveal>
              <SectionHeading number="06" title={c.contactTitle} sub={c.contactIntro} />
              <div className="contact-monogram" aria-hidden="true">
                X<span>.</span>
              </div>
            </Reveal>
            <Reveal delay={0.08} depth="card">
              <div className="contact-card">
                <ContactForm
                  projectType={(builderProject || projectType) ?? ""}
                  solutionInterest={(builderSolution || solutionInterest) ?? ""}
                  message={builderMsg}
                />
              </div>
            </Reveal>
          </div>
        </section>
      )}
    </main>
  );
}
