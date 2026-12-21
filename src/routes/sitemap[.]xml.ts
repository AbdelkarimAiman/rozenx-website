import { createFileRoute } from "@tanstack/react-router";
import { SITE_ORIGIN } from "@/lib/seo";
import { publicOfferings, services, solutions } from "@/lib/site-content";

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        let serviceSlugs = publicOfferings(services).map((s) => s.slug);
        let solutionSlugs = publicOfferings(solutions).map((s) => s.slug);
        try {
          const [{ fetchServices }, { fetchSolutions }] = await Promise.all([
            import("@/services/services.service"),
            import("@/services/solutions.service"),
          ]);
          const [liveServices, liveSolutions] = await Promise.all([
            fetchServices().catch(() => null),
            fetchSolutions().catch(() => null),
          ]);
          if (liveServices && liveServices.length > 0) {
            serviceSlugs = liveServices
              .filter((r) => (r as { is_published?: boolean }).is_published !== false)
              .map((r) => String((r as { slug?: string }).slug ?? ""))
              .filter(Boolean);
          }
          if (liveSolutions && liveSolutions.length > 0) {
            solutionSlugs = liveSolutions
              .filter((r) => (r as { is_published?: boolean }).is_published !== false)
              .map((r) => String((r as { slug?: string }).slug ?? ""))
              .filter(Boolean);
          }
        } catch {
          // Fall back to static published slugs when DB is unavailable.
        }

        const urls = [
          { loc: `${SITE_ORIGIN}/`, priority: "1.0" },
          ...serviceSlugs.map((slug) => ({
            loc: `${SITE_ORIGIN}/services/${slug}`,
            priority: "0.8",
          })),
          ...solutionSlugs.map((slug) => ({
            loc: `${SITE_ORIGIN}/solutions/${slug}`,
            priority: "0.8",
          })),
          { loc: `${SITE_ORIGIN}/privacy`, priority: "0.3" },
          { loc: `${SITE_ORIGIN}/terms`, priority: "0.3" },
        ];

        const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
          .map(
            (u) =>
              `  <url><loc>${xmlEscape(u.loc)}</loc><changefreq>weekly</changefreq><priority>${u.priority}</priority></url>`,
          )
          .join("\n")}\n</urlset>\n`;

        return new Response(body, {
          status: 200,
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
