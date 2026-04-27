<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Project-specific notes

This repo is **OpenClaw WebUI** — a ChatGPT-style web client for [openclaw/openclaw](https://github.com/openclaw/openclaw).

- **Stack:** Next.js 16 (App Router, Turbopack) + TS + Tailwind v4 + Auth.js v5 + Prisma 7 (SQLite, via `@prisma/adapter-better-sqlite3`).
- **Auth:** email magic link only. In dev the link is printed to the server console (no SMTP needed).
- **Middleware was renamed:** the file is `src/proxy.ts`, not `middleware.ts`.
- **Params are Promises:** `params: Promise<{ id: string }>` — always `await` before destructuring.
- **Prisma is the new v7 generator.** The client lives at `@/generated/prisma/client` and requires an adapter (`PrismaBetterSqlite3`) in the constructor. Never instantiate a second `PrismaClient` — import `prisma` from `@/lib/db`.
- **Secrets at rest:** Gateway tokens are encrypted with AES-256-GCM using `ENCRYPTION_KEY`. See `src/lib/crypto.ts`. Never store raw tokens.
- **Scaffolding conventions:** see `.agents/skills/adding-routes/SKILL.md` and the templates under `templates/`.
- **One-shot automation for new routes/pages:** `.devin/playbooks/add-route.md`.

## Before opening a PR

Run in order and make sure all three pass:

```bash
npm run lint
npm run typecheck
npm run build
```

Commit any Prisma migrations created under `prisma/migrations/`. Never commit `.env` or `dev.db`.
