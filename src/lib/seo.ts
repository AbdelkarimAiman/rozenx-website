import { siteSettings } from "./site-content";

export const SITE_ORIGIN = "https://rozenx.net";
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/og-image.png`;

export function toAbsoluteUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return SITE_ORIGIN;
  try {
    return new URL(trimmed, SITE_ORIGIN).href;
  } catch {
    return SITE_ORIGIN;
  }
}

function resolveRasterOgImage(candidate: string): string {
  const trimmed = candidate.trim();
  if (!trimmed) return DEFAULT_OG_IMAGE;
  if (/\.svg(?:[?#]|$)/i.test(trimmed)) return DEFAULT_OG_IMAGE;
  if (trimmed.startsWith("/")) return toAbsoluteUrl(trimmed);
  if (/^https:\/\//i.test(trimmed)) return trimmed;
  return DEFAULT_OG_IMAGE;
}

export interface SeoRow {
  page_key: string;
  title_en?: string | null;
  title_ar?: string | null;
  description_en?: string | null;
  description_ar?: string | null;
  og_image_url?: string | null;
  canonical_url?: string | null;
}

export interface SeoSettings {
  site_defaults?: {
    site_name_en?: string | null;
    site_name_ar?: string | null;
    twitter_handle?: string | null;
    tagline_en?: string | null;
    tagline_ar?: string | null;
  } | null;
  brand_assets?: {
    og_default_image_url?: string | null;
  } | null;
}

export function pickSeoRow(rows: SeoRow[] | undefined | null, pageKey: string): SeoRow | undefined {
  return rows?.find((r) => r.page_key === pageKey);
}

export function organizationJsonLd(settings?: SeoSettings | null) {
  const name = settings?.site_defaults?.site_name_en || "RoZenX";
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_ORIGIN}/#organization`,
    name,
    url: SITE_ORIGIN,
    logo: {
      "@type": "ImageObject",
      url: DEFAULT_OG_IMAGE,
      width: 1200,
      height: 630,
    },
    description:
      settings?.site_defaults?.tagline_en || "Human-led multidisciplinary operational excellence.",
  };
}

export function websiteJsonLd(settings?: SeoSettings | null) {
  const name = settings?.site_defaults?.site_name_en || "RoZenX";
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_ORIGIN}/#website`,
    url: SITE_ORIGIN,
    name,
    inLanguage: ["en", "ar"],
    publisher: { "@id": `${SITE_ORIGIN}/#organization` },
  };
}

export function serviceJsonLd(row: Record<string, unknown>, kind: "service" | "solution") {
  const name = (row["title_en"] as string) ?? "";
  const slug = (row["slug"] as string) ?? "";
  const description =
    (kind === "solution"
      ? (row["pitch_en"] as string | null)
      : (row["summary_en"] as string | null)) ?? "";
  const path = slug ? `/${kind === "service" ? "services" : "solutions"}/${slug}` : "/";
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name,
    url: toAbsoluteUrl(path),
    ...(description ? { description } : {}),
    provider: {
      "@type": "Organization",
      "@id": `${SITE_ORIGIN}/#organization`,
      name: "RoZenX",
      url: SITE_ORIGIN,
    },
  };
}

export function faqJsonLd(faqs: { question_en?: string | null; answer_en?: string | null }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs
      .filter((f) => Boolean(f.question_en?.trim()) && Boolean(f.answer_en?.trim()))
      .map((f) => ({
        "@type": "Question",
        name: f.question_en as string,
        acceptedAnswer: { "@type": "Answer", text: f.answer_en as string },
      })),
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: toAbsoluteUrl(item.path.split("#")[0] || "/"),
    })),
  };
}

export interface SeoHeadInput {
  pageKey: string;
  path: string;
  /** Fallback title (EN) when CMS row has none. */
  title?: string;
  description?: string;
  type?: "website" | "article" | "object";
  robots?: string;
  seoRows?: SeoRow[] | null;
  seoRow?: SeoRow | null;
  settings?: SeoSettings | null;
  jsonLd?: unknown[];
}

export function buildSeoHead(input: SeoHeadInput) {
  const row = input.seoRow ?? pickSeoRow(input.seoRows, input.pageKey);
  const settings = input.settings ?? undefined;
  const siteName =
    settings?.site_defaults?.site_name_en || siteSettings.site_defaults.site_name_en || "RoZenX";
  const rawTitle = row?.title_en?.trim() || input.title || siteName;
  const title = rawTitle.includes(siteName) ? rawTitle : `${rawTitle} | ${siteName}`;
  const description =
    row?.description_en?.trim() ||
    input.description ||
    "RoZenX — Human-led multidisciplinary operational excellence.";
  const ogImage = resolveRasterOgImage(
    row?.og_image_url?.trim() ||
      settings?.brand_assets?.og_default_image_url?.trim() ||
      siteSettings.brand_assets.og_default_image_url?.trim() ||
      "",
  );
  const canonical = toAbsoluteUrl(row?.canonical_url?.trim() || input.path);
  const rawHandle = settings?.site_defaults?.twitter_handle?.trim() || "";
  const twitterHandle = rawHandle ? (rawHandle.startsWith("@") ? rawHandle : `@${rawHandle}`) : "";
  const meta: Record<string, string>[] = [
    { title },
    { name: "description", content: description },
    ...(input.robots ? [{ name: "robots", content: input.robots }] : []),
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: input.type ?? "website" },
    { property: "og:url", content: canonical },
    { property: "og:site_name", content: siteName },
    { property: "og:locale", content: "en_US" },
    { property: "og:locale:alternate", content: "ar_AR" },
    { property: "og:image", content: ogImage },
    { property: "og:image:alt", content: title },
    ...(ogImage === DEFAULT_OG_IMAGE
      ? [
          { property: "og:image:type", content: "image/png" },
          { property: "og:image:width", content: "1200" },
          { property: "og:image:height", content: "630" },
        ]
      : []),
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: ogImage },
    { name: "twitter:image:alt", content: title },
    ...(twitterHandle ? [{ name: "twitter:site", content: twitterHandle }] : []),
  ];
  const links: Record<string, string>[] = [
    { rel: "canonical", href: canonical },
    { rel: "alternate", hrefLang: "en", href: canonical },
    { rel: "alternate", hrefLang: "x-default", href: canonical },
  ];
  const jsonLd = (input.jsonLd ?? []).filter(Boolean);
  return {
    meta,
    links,
    ...(jsonLd.length
      ? {
          scripts: jsonLd.map((data, idx) => ({
            id: `rozenx-jsonld-${idx}`,
            type: "application/ld+json",
            children: JSON.stringify(data).replace(/</g, "\\u003c"),
          })),
        }
      : {}),
  };
}

/** Loader helper: fetch live SEO row + settings (+faqs) with static fallback safety. */
export async function loadSeoContext(pageKey: string, withFaqs = false) {
  try {
    const { fetchSeoRow } = await import("@/services/seo.service");
    const { fetchSiteSetting } = await import("@/services/settings.service");
    const [seoRow, siteDefaults, brandAssets, faqs] = await Promise.all([
      fetchSeoRow(pageKey).catch(() => null),
      fetchSiteSetting("site_defaults").catch(() => undefined),
      fetchSiteSetting("brand_assets").catch(() => undefined),
      withFaqs
        ? import("@/services/faqs.service").then((m) => m.fetchFaqs()).catch(() => [])
        : Promise.resolve([] as unknown[]),
    ]);
    return {
      seoRow,
      settings: {
        site_defaults: (siteDefaults as SeoSettings["site_defaults"]) ?? null,
        brand_assets: (brandAssets as SeoSettings["brand_assets"]) ?? null,
      } satisfies SeoSettings,
      faqs: faqs as { question_en?: string | null; answer_en?: string | null }[],
    };
  } catch {
    return { seoRow: null, settings: null, faqs: [] };
  }
}
