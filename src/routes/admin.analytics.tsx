import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/analytics")({
  head: () => ({
    meta: [{ title: "RoZenX Admin — Analytics" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});
