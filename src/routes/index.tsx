import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { PublicHome } from "@/components/rozenx/public-home";
import { pageHead } from "@/components/rozenx/page-shell";
import { siteSettings, copy } from "@/lib/site-content";
import {
  loadSeoContext,
  buildSeoHead,
  organizationJsonLd,
  websiteJsonLd,
  faqJsonLd,
} from "@/lib/seo";
export const Route = createFileRoute("/")({
  validateSearch: z.object({
    project_type: z.string().optional(),
    solution_interest: z.string().optional(),
  }),
  loader: async () => {
    const seo = await loadSeoContext("home", true);
    const head = buildSeoHead({
      pageKey: "home",
      path: "/",
      title: "Digital studio for ambitious teams",
      description:
        "High-craft digital execution for startups, SMEs, entrepreneurs, and ambitious individuals — from strategy to secure, production-ready delivery.",
      seoRow: seo.seoRow,
      settings: seo.settings,
      jsonLd: [
        organizationJsonLd(seo.settings),
        websiteJsonLd(seo.settings),
        faqJsonLd(
          seo.faqs.length
            ? seo.faqs
            : copy.en.faq.map(([q, a]) => ({
                question_en: q ?? null,
                answer_en: a ?? null,
              })),
        ),
      ],
    });
    return { head };
  },
  head: ({ loaderData }) => ({
    ...(loaderData?.head ??
      pageHead(
        "Digital studio for ambitious teams",
        "High-craft digital execution for startups, SMEs, entrepreneurs, and ambitious individuals — from strategy to secure, production-ready delivery.",
        { path: "/" },
      )),
    links: [
      ...(((loaderData?.head?.links as { rel: string }[]) ?? []) as never[]),
      { rel: "preload", as: "image", href: siteSettings.hero.image_url },
    ] as never,
  }),
  component: Index,
});
function Index() {
  const search = Route.useSearch();
  return (
    <PublicHome
      {...(search.project_type ? { projectType: search.project_type } : {})}
      {...(search.solution_interest ? { solutionInterest: search.solution_interest } : {})}
    />
  );
}
