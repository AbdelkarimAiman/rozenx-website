import { createFileRoute } from "@tanstack/react-router";

/**
 * /admin/leads layout: the lazy component renders the list screen plus an
 * <Outlet/> for the $id detail (Batch C renders detail as a Sheet drawer
 * from the list on lg+, full page on mobile — same data source).
 */
export const Route = createFileRoute("/admin/leads")({
  head: () => ({
    meta: [{ title: "RoZenX Admin — Leads" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});
