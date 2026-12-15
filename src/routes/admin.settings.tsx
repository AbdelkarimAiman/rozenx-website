import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/settings")({
  head: () => ({
    meta: [{ title: "RoZenX Admin — Settings" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});
