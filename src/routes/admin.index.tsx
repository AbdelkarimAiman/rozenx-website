import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [{ title: "RoZenX Admin — Dashboard" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});
