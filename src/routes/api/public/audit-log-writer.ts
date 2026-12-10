import { createFileRoute } from "@tanstack/react-router";
// Server-only logic is loaded inside the handler so it never reaches the browser bundle.
const handle = async (request: Request) =>
  (await import("@/lib/api/audit-log-writer.server")).handleAuditLogWriter(request);
export const Route = createFileRoute("/api/public/audit-log-writer")({
  server: {
    handlers: {
      POST: ({ request }) => handle(request),
    },
  },
});
