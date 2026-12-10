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
export function Header() {
  const { t } = useTranslation();
  const { theme, setTheme, locale, setLocale } = usePreferences();
  const ThemeIcon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
  return (
    <>
      <a href="#main" className="skip-link">
        {t("skip")}
      </a>
      <header className="site-header">
        <div className="site-container flex h-full items-center justify-between gap-4">
          <Link to="/" aria-label="RoZenX">
            <Brand />
          </Link>
          <nav aria-label={t("navigation")} className="hidden items-center gap-7 xl:flex">
            {nav.map((key) => (
              <Link key={key} to="/" hash={key} className="nav-link">
                {t(key)}
              </Link>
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
                <nav className="mt-8 flex flex-col gap-4">
                  {[...nav, "contact"].map((key) => (
                    <SheetClose key={key} asChild>
                      <Link to="/" hash={key} className="nav-link">
                        {t(key)}
                      </Link>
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
  const visible = navLinks
    .filter((link) => link.is_visible)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((link) => link.key);
  const sectionKeys = visible.filter((key) => key !== "privacy" && key !== "terms");
  const half = Math.ceil(sectionKeys.length / 2);
  const column = (title: string, keys: string[]) => (
    <div className="min-w-0">
      <h2 className="footer-heading">{title}</h2>
      <ul className="mt-3 flex flex-col">
        {keys.map((key) => (
          <li key={key}>
            {key === "privacy" ? (
              <Link className="nav-link" to="/privacy">
                {t(key)}
              </Link>
            ) : key === "terms" ? (
              <Link className="nav-link" to="/terms">
                {t(key)}
              </Link>
            ) : (
              <Link className="nav-link" to="/" hash={key}>
                {t(key)}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
  if (!visibleSection("footer")) return null;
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
          {column(t("navigation"), sectionKeys.slice(0, half))}
          {column(c.company, sectionKeys.slice(half))}
          {column(
            c.legal,
            visible.filter((key) => key === "privacy" || key === "terms"),
          )}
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
