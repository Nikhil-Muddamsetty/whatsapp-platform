# Notes for AI coding assistants

WhatsApp Business inbox (POC). TypeScript, Next.js App Router, Drizzle ORM on plain Postgres, pg-boss queue.

- Keep it small and boring: no new services or dependencies unless clearly needed. Must stay runnable on any Postgres (no Supabase-only features).
- Settings: add new env vars to `src/lib/env.ts` (zod-checked) and `.env.example`. Never commit real secrets.
- Database: edit `src/db/schema.ts`, then `npm run db:generate` to create a migration in `drizzle/`. Commit the migration.
- Webhook handling must stay idempotent (Meta retries). Use unique keys + `onConflictDoNothing`.
- WhatsApp API calls live only in `src/lib/whatsapp.ts`.
- Before finishing: `npm run typecheck && npm test && npm run build`.
