import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/content/process")({
  head: () => ({
    meta: [{ title: "RoZenX Admin — Process" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});
