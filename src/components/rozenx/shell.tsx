import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { ArrowUpRight, ArrowUp, Menu, Monitor, Moon, Sun, Globe2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetTitle, SheetTrigger, SheetClose } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { usePreferences } from "./provider";
import { useNavLinks } from "@/queries/use-nav-links";
import { useSectionsVisibility } from "@/queries/use-sections-visibility";
import { useState, useEffect } from "react";
import type { Theme } from "@/lib/preferences";
import { copy, navLinks, visibleSection } from "@/lib/site-content";
export function Brand() {
  return (
    <span className="brand" dir="ltr">
      RoZen<span className="brand-x">X</span>
      <span className="text-primary">.</span>
    </span>
  );
}
const nav = ["services", "solutions", "process", "portfolio", "faq"] as const;
type NormalizedNavItem = {
  key: string;
  href: string;
  label: string;
};

function resolveNavItem(
  link: Record<string, unknown>,
  locale: string,
  t: (k: never) => string,
): NormalizedNavItem {
  const rawHref = typeof link["href"] === "string" ? link["href"].trim() : "";
  const rawKey = typeof link["key"] === "string" ? link["key"].trim() : "";
  const derivedKey = rawKey || rawHref.replace(/^\/?#/, "").replace(/^\//, "") || "home";
  const href = rawHref || `/#${derivedKey}`;
  const ar = link["label_ar"];
  const en = link["label_en"];
  const fallback = t(derivedKey as never);
  const label =
    locale === "ar" && typeof ar === "string" && ar.trim()
      ? ar
      : typeof en === "string" && en.trim()
        ? en
        : fallback !== derivedKey
          ? fallback
          : derivedKey;
  return { key: derivedKey, href, label };
}

function renderNavLink(item: NormalizedNavItem, className = "nav-link") {
  if (item.key === "privacy" || item.href === "/privacy" || item.href === "/#privacy") {
    return (
      <Link className={className} to="/privacy">
        {item.label}
      </Link>
    );
  }
  if (item.key === "terms" || item.href === "/terms" || item.href === "/#terms") {
    return (
      <Link className={className} to="/terms">
        {item.label}
      </Link>
    );
  }
  if (item.href.startsWith("/") && !item.href.startsWith("/#")) {
    return (
      <a className={className} href={item.href}>
        {item.label}
      </a>
    );
  }
  return (
    <Link className={className} to="/" hash={item.href.replace(/^\/?#/, "")}>
      {item.label}
    </Link>
  );
}
export function Header() {
  const { t } = useTranslation();
  const { theme, setTheme, locale, setLocale } = usePreferences();
  const headerNavQ = useNavLinks("header");
  const liveHeader =
    headerNavQ.data && headerNavQ.data.length > 0
      ? (headerNavQ.data as Record<string, unknown>[])
          .filter((l) => l["is_visible"] !== false)
          .sort(
            (a, b) =>
              (typeof a["sort_order"] === "number" ? a["sort_order"] : 0) -
              (typeof b["sort_order"] === "number" ? b["sort_order"] : 0),
          )
      : null;
  const headerItems: NormalizedNavItem[] = liveHeader
    ? liveHeader.map((link) => resolveNavItem(link, locale, t))
    : nav.map((key) => ({ key: key as string, href: `/#${key}`, label: t(key) }));
  const ThemeIcon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <>
      <a href="#main" className="skip-link">
        {t("skip")}
      </a>
      <header className={scrolled ? "site-header is-scrolled" : "site-header"}>
        <div className="site-container flex h-full items-center justify-between gap-4">
          <Link to="/" aria-label="RoZenX">
            <Brand />
          </Link>
          <nav aria-label={t("navigation")} className="hidden items-center gap-7 xl:flex">
            {headerItems.map((item) => (
              <span key={item.key + item.href}>{renderNavLink(item)}</span>
            ))}
          </nav>
          <div className="flex items-center gap-1 sm:gap-3">
            <Button
              variant="ghost"
              size="icon"
              title={t("language")}
              aria-label={t("language")}
              onClick={() => setLocale(locale === "en" ? "ar" : "en")}
            >
              <Globe2 />
            </Button>
            <span className="hidden text-xs text-muted-foreground sm:block" aria-hidden="true">
              {locale === "en" ? "EN" : "AR"}
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  title={t("appearance")}
                  aria-label={t("appearance")}
                >
                  <ThemeIcon />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>{t("appearance")}</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={theme}
                  onValueChange={(v) => {
                    if (v === "light" || v === "dark" || v === "system") setTheme(v as Theme);
                  }}
                >
                  {(["light", "dark", "system"] as const).map((v) => (
                    <DropdownMenuRadioItem key={v} value={v}>
                      {t(v)}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button asChild className="hidden sm:inline-flex">
              <Link to="/" hash="contact">
                {t("getInTouch")}
                <ArrowUpRight className="rtl:rotate-180" />
              </Link>
            </Button>
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="xl:hidden" aria-label={t("menu")}>
                  <Menu />
                </Button>
              </SheetTrigger>
              <SheetContent side={locale === "ar" ? "left" : "right"} aria-describedby={undefined}>
                <SheetTitle>{t("navigation")}</SheetTitle>
                <nav aria-label={t("navigation")} className="mt-8 flex flex-col gap-4">
                  {[
                    ...headerItems,
                    ...(headerItems.some((i) => i.key === "contact" || i.href === "/#contact")
                      ? []
                      : [{ key: "contact", href: "/#contact", label: t("contact") }]),
                  ].map((item) => (
                    <SheetClose key={item.key + item.href} asChild>
                      {renderNavLink(item)}
                    </SheetClose>
                  ))}
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>
    </>
  );
}
export function Footer() {
  const { t } = useTranslation();
  const { reduced, setReduced, locale } = usePreferences();
  const c = copy[locale];
  const sectionsQ = useSectionsVisibility();
  const liveVisibility =
    sectionsQ.data && sectionsQ.data.length > 0
      ? Object.fromEntries(
          (sectionsQ.data as { section_id: string; is_visible: boolean }[]).map((r) => [
            r.section_id,
            r.is_visible,
          ]),
        )
      : null;
  const footerVisible = liveVisibility
    ? liveVisibility["footer"] !== false
    : visibleSection("footer");
  const navQ = useNavLinks("footer");
  const liveNav = navQ.data && navQ.data.length > 0 ? navQ.data : null;
  const footerItems: NormalizedNavItem[] = (
    liveNav
      ? liveNav.filter((link) => link.is_visible !== false)
      : navLinks.filter((link) => link.is_visible)
  )
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((link) => resolveNavItem(link as unknown as Record<string, unknown>, locale, t));
  const legalItems = footerItems.filter(
    (item) =>
      item.href === "/privacy" ||
      item.href === "/terms" ||
      item.key === "privacy" ||
      item.key === "terms",
  );
  const sectionItems = footerItems.filter(
    (item) =>
      item.href !== "/privacy" &&
      item.href !== "/terms" &&
      item.key !== "privacy" &&
      item.key !== "terms",
  );
  const half = Math.ceil(sectionItems.length / 2);
  const column = (title: string, items: NormalizedNavItem[]) => (
    <div className="min-w-0">
      <h2 className="footer-heading">{title}</h2>
      <ul className="mt-3 flex flex-col">
        {items.map((item) => (
          <li key={item.key + item.href}>{renderNavLink(item)}</li>
        ))}
      </ul>
    </div>
  );
  if (!footerVisible) {
    return (
      <footer id="footer" className="footer-band">
        <div className="site-container">
          <div className="footer-bottom">
            <p>
              © {new Date().getFullYear()} RoZenX. {t("rights")}
            </p>
          </div>
        </div>
      </footer>
    );
  }
  return (
    <footer id="footer" className="footer-band">
      <div className="site-container">
        <div className="footer-columns">
          <div className="footer-brand">
            <Link to="/" aria-label="RoZenX">
              <Brand />
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">
              {t("positioning")}
            </p>
            <Button asChild className="mt-6">
              <Link to="/" hash="contact">
                {t("getInTouch")}
                <ArrowUpRight className="rtl:rotate-180" />
              </Link>
            </Button>
          </div>
          {column(t("navigation"), sectionItems.slice(0, half))}
          {column(c.company || (locale === "ar" ? "الشركة" : "Company"), sectionItems.slice(half))}
          {column(c.legal || (locale === "ar" ? "قانوني" : "Legal"), legalItems)}
        </div>
        <div className="footer-bottom">
          <p>
            © {new Date().getFullYear()} RoZenX. {t("rights")}
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <label className="flex min-h-11 items-center gap-3">
              <Switch
                checked={reduced}
                onCheckedChange={setReduced}
                aria-label={t("reducedMotion")}
              />
              {t("reducedMotion")}
            </label>
            <Button variant="outline" size="icon" asChild title={t("top")}>
              <a href="#main" aria-label={t("top")}>
                <ArrowUp />
              </a>
            </Button>
          </div>
        </div>
      </div>
    </footer>
  );
}
