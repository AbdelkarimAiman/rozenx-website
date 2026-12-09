import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, ArrowUp, Menu, Monitor, Moon, Sun, Globe2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Sheet, SheetContent, SheetTitle, SheetTrigger, SheetClose } from '@/components/ui/sheet';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuLabel } from '@/components/ui/dropdown-menu';
import { usePreferences } from './provider';
import type { Theme } from '@/lib/preferences';
export function Brand() { return <span className="brand" dir="ltr">RoZen<span className="brand-x">X</span><span className="text-primary">.</span></span>; }
const nav = ['services', 'solutions', 'process', 'portfolio', 'faq'] as const;
export function Header() {
 const { t } = useTranslation(); const { theme, setTheme, locale, setLocale } = usePreferences();
 const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;
 return <><a href="#main" className="skip-link">{t('skip')}</a><header className="site-header"><div className="site-container flex h-full items-center justify-between gap-4">
 <Link to="/" aria-label="RoZenX"><Brand /></Link>
 <nav aria-label={t('navigation')} className="hidden items-center gap-7 xl:flex">{nav.map(key => <Link key={key} to="/" hash={key} className="nav-link">{t(key)}</Link>)}</nav>
 <div className="flex items-center gap-1 sm:gap-3">
 <Button variant="ghost" size="icon" title={t('language')} aria-label={t('language')} onClick={() => setLocale(locale === 'en' ? 'ar' : 'en')}><Globe2 /></Button>
 <span className="hidden text-xs text-muted-foreground sm:block" aria-hidden="true">{locale === 'en' ? 'EN' : 'AR'}</span>
 <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" title={t('appearance')} aria-label={t('appearance')}><ThemeIcon /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuLabel>{t('appearance')}</DropdownMenuLabel><DropdownMenuRadioGroup value={theme} onValueChange={v => { if (v === 'light' || v === 'dark' || v === 'system') setTheme(v as Theme); }}>{(['light','dark','system'] as const).map(v => <DropdownMenuRadioItem key={v} value={v}>{t(v)}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup></DropdownMenuContent></DropdownMenu>
 <Button asChild className="hidden sm:inline-flex"><Link to="/" hash="contact">{t('getInTouch')}<ArrowUpRight className="rtl:rotate-180" /></Link></Button>
 <Sheet><SheetTrigger asChild><Button variant="ghost" size="icon" className="xl:hidden" aria-label={t('menu')}><Menu /></Button></SheetTrigger><SheetContent side={locale === 'ar' ? 'left' : 'right'} aria-describedby={undefined}><SheetTitle>{t('navigation')}</SheetTitle><nav className="mt-8 flex flex-col gap-4">{[...nav,'contact'] .map(key => <SheetClose key={key} asChild><Link to="/" hash={key} className="nav-link">{t(key)}</Link></SheetClose>)}</nav></SheetContent></Sheet>
 </div></div></header></>;
}
export function Footer() {
 const { t } = useTranslation(); const { reduced, setReduced } = usePreferences();
 return <footer id="footer" className="footer-band"><div className="site-container"><div className="flex flex-wrap items-start justify-between gap-8 pb-10"><Link to="/" aria-label="RoZenX"><Brand /></Link><div className="flex flex-wrap gap-x-8 gap-y-2">{nav.map(key => <Link className="nav-link" key={key} to="/" hash={key}>{t(key)}</Link>)}</div><Button variant="outline" size="icon" asChild title={t('top')}><a href="#main" aria-label={t('top')}><ArrowUp /></a></Button></div><div className="flex flex-wrap items-center justify-between gap-5 border-t pt-6 text-xs text-muted-foreground"><p>© {new Date().getFullYear()} RoZenX. {t('rights')}</p><div className="flex items-center gap-6"><Link className="nav-link" to="/privacy">{t('privacy')}</Link><Link className="nav-link" to="/terms">{t('terms')}</Link></div><label className="flex min-h-11 items-center gap-3"><Switch checked={reduced} onCheckedChange={setReduced} aria-label={t('reducedMotion')} />{t('reducedMotion')}</label></div></div></footer>;
}
