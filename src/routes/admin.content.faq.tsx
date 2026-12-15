import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/content/faq")({
  head: () => ({
    meta: [{ title: "RoZenX Admin — Faq" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});
