<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Application architecture

- Keep TanStack Start/Router and Tailwind v4; the execution pack's older framework references describe intent, not a replacement stack.
- Share public chrome and preference providers in the root; route files own page metadata and content so every URL loads independently.
- Use a per-provider i18next instance and an external pre-paint preference script to avoid cross-request locale state and first-paint theme flashes.
- Keep admin route shells unconnected in Stage 1; do not imply working authentication.
- Stage 2 public data uses typed bilingual fixtures and publication/visibility gates; replace the source with Stage 3 data without changing presentation contracts.
- Contact remains a validation-only draft until verified server submission is implemented; never simulate delivery or store inquiries in browser storage.
- Detail-page contact handoff uses validated optional search parameters so project and solution choices survive navigation.
- Scroll reveals render visible on the server and hide only after mount (`Reveal`); never ship server HTML with opacity 0, so content survives slow or failed scripts.
- Font `@import`s in src/styles.css must name a CSS file that exists in the package; a missing one fails the whole stylesheet build.

- Stage 3 backend follows the uploaded blueprint: 13 locked tables, roles on `profiles` (owner's choice), guarded by `trg_guard_profile`; never add tables/columns or weaken that trigger without a blueprint change.
- The blueprint's Edge Functions are TanStack server routes; each route file only dynamic-imports its handler from `src/lib/api/*.server.ts` so service-role code never reaches the browser bundle.
- `inquiries`, `site_settings` and `sections_visibility` are written only through their RPCs or the service role; never grant browsers INSERT/UPDATE on them.
- Staff endpoints verify the caller's bearer token and active role in the handler (`authenticateStaff`) before any service-role work.
- Storage read rules are staff-only for every bucket; public files are served by public bucket URLs or signed links, never by an anyone-reads rule (which lets visitors list the whole bucket).
