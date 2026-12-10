import { createFileRoute } from "@tanstack/react-router";
// Server-only logic is loaded inside the handler so it never reaches the browser bundle.
const handle = async (request: Request) =>
  (await import("@/lib/api/csv-export-leads.server")).handleCsvExportLeads(request);
export const Route = createFileRoute("/api/csv-export-leads")({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      POST: ({ request }) => handle(request),
    },
  },
});
