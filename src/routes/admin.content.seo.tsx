import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/content/seo")({
  head: () => ({
    meta: [{ title: "RoZenX Admin — Seo" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});
