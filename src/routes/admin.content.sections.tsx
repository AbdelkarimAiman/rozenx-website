import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/content/sections")({
  head: () => ({
    meta: [{ title: "RoZenX Admin — Sections" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});
