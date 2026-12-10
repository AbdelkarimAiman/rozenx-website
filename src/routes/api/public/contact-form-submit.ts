import { createFileRoute } from "@tanstack/react-router";
// Server-only logic is loaded inside the handler so it never reaches the browser bundle.
const handle = async (request: Request) =>
  (await import("@/lib/api/contact-form-submit.server")).handleContactFormSubmit(request);
export const Route = createFileRoute("/api/public/contact-form-submit")({
  server: {
    handlers: {
      POST: ({ request }) => handle(request),
    },
  },
});
