import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/audit")({
  head: () => ({
    meta: [{ title: "RoZenX Admin — Audit log" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});
