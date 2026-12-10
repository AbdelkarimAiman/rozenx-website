import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { PublicHome } from "@/components/rozenx/public-home";
import { pageHead } from "@/components/rozenx/page-shell";
import { siteSettings } from "@/lib/site-content";
export const Route = createFileRoute("/")({
  validateSearch: z.object({
    project_type: z.string().optional(),
    solution_interest: z.string().optional(),
  }),
  head: () => ({
    ...pageHead(
      "Digital studio for ambitious teams",
      "High-craft digital execution for startups, SMEs, entrepreneurs, and ambitious individuals — from strategy to secure, production-ready delivery.",
    ),
    links: [{ rel: "preload", as: "image", href: siteSettings.hero.image_url }],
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
