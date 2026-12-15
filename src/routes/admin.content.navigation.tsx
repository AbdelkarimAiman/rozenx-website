import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/content/navigation")({
  head: () => ({
    meta: [
      { title: "RoZenX Admin — Navigation" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});
