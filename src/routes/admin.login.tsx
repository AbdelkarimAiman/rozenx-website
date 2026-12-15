import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/login")({
  head: () => ({
    meta: [{ title: "RoZenX Admin — Log in" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});
