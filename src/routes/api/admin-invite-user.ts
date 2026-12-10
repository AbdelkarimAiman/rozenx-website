import { createFileRoute } from "@tanstack/react-router";
// Server-only logic is loaded inside the handler so it never reaches the browser bundle.
const handle = async (request: Request) =>
  (await import("@/lib/api/admin-invite-user.server")).handleAdminInviteUser(request);
export const Route = createFileRoute("/api/admin-invite-user")({
  server: {
    handlers: {
      POST: ({ request }) => handle(request),
    },
  },
});
