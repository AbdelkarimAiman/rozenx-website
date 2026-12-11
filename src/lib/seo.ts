import { siteSettings } from "./site-content";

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
    name,
    description:
      settings?.site_defaults?.tagline_en || "Human-led multidisciplinary operational excellence.",
  };
}

export function serviceJsonLd(row: Record<string, unknown>, kind: "service" | "solution") {
  const name = (row["title_en"] as string) ?? "";
  const description =
    (kind === "solution"
      ? (row["pitch_en"] as string | null)
      : (row["summary_en"] as string | null)) ?? "";
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name,
    ...(description ? { description } : {}),
    provider: { "@type": "Organization", name: "RoZenX" },
  };
}

export function faqJsonLd(faqs: { question_en?: string | null; answer_en?: string | null }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs
      .filter((f) => f.question_en)
      .map((f) => ({
        "@type": "Question",
        name: f.question_en as string,
        acceptedAnswer: { "@type": "Answer", text: f.answer_en ?? "" },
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
      item: item.path,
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
  const ogImage =
    row?.og_image_url?.trim() ||
    settings?.brand_assets?.og_default_image_url?.trim() ||
    siteSettings.brand_assets.og_default_image_url?.trim() ||
    "";
  const canonical = row?.canonical_url?.trim() || input.path;
  const twitterHandle = settings?.site_defaults?.twitter_handle?.trim() || "";
  const meta: Record<string, string>[] = [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: input.type ?? "website" },
    { property: "og:site_name", content: siteName },
    { property: "og:locale", content: "en_US" },
    ...(ogImage ? [{ property: "og:image", content: ogImage }] : []),
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    ...(ogImage ? [{ name: "twitter:image", content: ogImage }] : []),
    ...(twitterHandle ? [{ name: "twitter:site", content: twitterHandle }] : []),
  ];
  const links: Record<string, string>[] = [
    { rel: "canonical", href: canonical },
    { rel: "alternate", hrefLang: "en", href: canonical },
    { rel: "alternate", hrefLang: "ar", href: canonical },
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
            children: JSON.stringify(data),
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
