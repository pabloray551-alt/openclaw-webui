# OpenClaw WebUI

A ChatGPT-style web client for [openclaw/openclaw](https://github.com/openclaw/openclaw).

- Log in with an email magic link.
- Chat with streaming responses against your own openclaw Gateway.
- Conversation history is stored locally (SQLite).
- Per-user encrypted Gateway URL + token.

## Stack

- **Next.js 16** (App Router, Turbopack) + **TypeScript** + **Tailwind v4** + **shadcn-style UI primitives**
- **Auth.js v5** (email magic link; Prisma session adapter)
- **Prisma 7** + **SQLite** (swap to Postgres by changing the datasource and the adapter)
- **BFF** to the openclaw Gateway using an OpenAI-compatible `/v1/chat/completions` SSE contract
- **`lucide-react`** icons, **`react-markdown`** + **`rehype-highlight`** for rendered responses

## Quick start

```bash
cp .env.example .env
# Generate AUTH_SECRET and ENCRYPTION_KEY (32-byte base64 each):
echo "AUTH_SECRET=$(openssl rand -base64 32)" >> .env
echo "ENCRYPTION_KEY=$(openssl rand -base64 32)" >> .env

npm install          # runs `prisma generate` via postinstall
npm run db:migrate   # apply migrations to ./dev.db
npm run dev
```

Open http://localhost:3000, enter your email, and **look in the terminal** — the magic login link is printed to the server console when no SMTP is configured, so you can log in instantly without any external service.

Once signed in:

1. Go to **Settings** (`/settings`).
2. Enter your openclaw Gateway URL (e.g. `https://gateway.example.com`) and, if required, a bearer token.
3. Go back to the chat and start messaging.

## Environment variables

| Variable | Required | What it does |
| --- | --- | --- |
| `DATABASE_URL` | yes | SQLite connection string. Default: `file:./dev.db`. |
| `AUTH_SECRET` | yes | Auth.js session encryption key. Generate with `openssl rand -base64 32`. |
| `ENCRYPTION_KEY` | yes | 32-byte base64 key used to encrypt stored Gateway tokens at rest. |
| `AUTH_EMAIL_SERVER` | no | SMTP URL, e.g. `smtp://user:pass@smtp.example.com:587`. If unset, magic links are logged to the server console (dev mode). |
| `AUTH_EMAIL_FROM` | no | From address for magic-link emails. |
| `NEXT_PUBLIC_DEFAULT_GATEWAY_URL` | no | Hint shown as the placeholder in Settings. |

## Scripts

- `npm run dev` — start the dev server with HMR.
- `npm run build` — production build.
- `npm run start` — run the production build.
- `npm run lint` — ESLint (Next.js + TypeScript rules).
- `npm run typecheck` — `tsc --noEmit`.
- `npm run db:migrate` — `prisma migrate dev`.
- `npm run db:generate` — regenerate the Prisma client.

## Project layout

```
src/
  app/
    layout.tsx              ← root html/body, fonts, globals
    login/page.tsx          ← magic-link login form
    (app)/                  ← authenticated layout (sidebar + main)
      layout.tsx
      page.tsx              ← redirects to latest or fresh conversation
      c/[id]/page.tsx       ← a single conversation
      settings/page.tsx     ← Gateway URL + token
    api/
      auth/[...nextauth]/   ← Auth.js handlers
      conversations/        ← CRUD for conversations
      chat/route.ts         ← POST: SSE-streamed proxy to the Gateway
      settings/route.ts     ← GET/PUT per-user Gateway config
  components/
    chat/                   ← Sidebar, ChatView, MessageBubble, Markdown
    settings/               ← SettingsForm
    ui/                     ← Button, Input, Textarea primitives
  lib/
    auth.ts                 ← NextAuth v5 config
    db.ts                   ← Prisma client singleton
    openclaw.ts             ← Gateway client + SSE parser
    crypto.ts               ← AES-256-GCM encryption for stored tokens
    utils.ts                ← `cn()` helper
  proxy.ts                  ← Next.js 16 proxy (formerly middleware) — auth-gates all pages
  generated/prisma/         ← Prisma client output (gitignored)
  types/next-auth.d.ts      ← Session type augmentation

prisma/
  schema.prisma             ← Auth.js + Chat + UserSettings models
  migrations/               ← Committed migration history

templates/                  ← Scaffolding templates used by the "Add route" playbook
.agents/skills/             ← Skills for Devin / Claude / other agents
```

## Adding a new route or page

The `.agents/skills/adding-routes/SKILL.md` document describes the exact conventions this project uses for new routes and pages, including the templates in `templates/`. A Devin playbook at `.devin/playbooks/add-route.md` turns this into a one-shot automation — point an agent at that playbook and describe what you want in one sentence, e.g. *"add a page at `/skills` that lists the user's installed skills from the Gateway."*

## Notes

- The chat BFF speaks OpenAI-compatible `/v1/chat/completions` streaming by default. If your Gateway exposes a different endpoint or message shape, adapt `src/lib/openclaw.ts#chatCompletion()` — the rest of the pipeline is transport-agnostic.
- Tokens are encrypted with AES-256-GCM using `ENCRYPTION_KEY`. **Losing that key means all stored Gateway tokens become unrecoverable.**
- `src/generated/prisma/` is generated code and is excluded from ESLint and git.

## License

MIT.
