import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/leads/$id")({
  head: () => ({
    meta: [
      { title: "RoZenX Admin — Lead detail" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});
