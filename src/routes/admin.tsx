import { createFileRoute } from "@tanstack/react-router";

/**
 * /admin layout route. The component itself lives in admin.lazy.tsx
 * (AuthProvider + guards + shell) so nothing admin-only is inlined into
 * the public entry chunk; /admin/login is exempt from the shell there.
 */
export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [{ title: "RoZenX Admin" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});
