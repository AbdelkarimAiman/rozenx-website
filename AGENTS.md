# Engineering Guidelines

## Application architecture

- Keep TanStack Start/Router and Tailwind v4; `docs/MASTER_BLUEPRINT.md` is the authoritative specification source of truth.
- Share public chrome and preference providers in the root; route files own page metadata and content so every URL loads independently.
- Use a per-provider i18next instance and an external pre-paint preference script to avoid cross-request locale state and first-paint theme flashes.
- Keep `supabase/migrations/` as the authoritative SQL/RLS source of truth and never commit secret values to the repository.
