import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/content/hero")({
  head: () => ({
    meta: [{ title: "RoZenX Admin — Hero" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});
