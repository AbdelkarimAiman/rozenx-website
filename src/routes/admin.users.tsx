import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/users")({
  head: () => ({
    meta: [{ title: "RoZenX Admin — Users" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});
