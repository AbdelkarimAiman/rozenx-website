import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/content/portfolio")({
  head: () => ({
    meta: [{ title: "RoZenX Admin — Portfolio" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});
