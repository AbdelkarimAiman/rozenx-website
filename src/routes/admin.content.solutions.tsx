import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/content/solutions")({
  head: () => ({
    meta: [{ title: "RoZenX Admin — Solutions" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});
