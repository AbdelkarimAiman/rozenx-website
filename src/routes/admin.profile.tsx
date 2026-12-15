import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/profile")({
  head: () => ({
    meta: [{ title: "RoZenX Admin — Profile" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});
