import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/content/services")({
  head: () => ({
    meta: [{ title: "RoZenX Admin — Services" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});
