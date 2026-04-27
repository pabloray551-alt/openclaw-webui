# Adding routes and pages

How to extend OpenClaw WebUI with a new API route, page, or both.

## File layout recap

- Public pages (e.g. login): `src/app/<segment>/page.tsx`.
- Authenticated pages (sidebar + chat chrome): `src/app/(app)/<segment>/page.tsx`.
- API route handlers: `src/app/api/<segment>/route.ts`.
- Shared client components: `src/components/<area>/<name>.tsx`.
- Shared server utilities: `src/lib/<name>.ts`.

The `(app)` route group is important — its layout checks the session and renders the sidebar. Put any authenticated UI under it so users can't land on a chromeless page by mistake.

## Conventions (enforced)

1. **Auth first.** The first thing every page under `(app)/` and every API route does is call `auth()` and `redirect("/login")` / return 401. Never assume a session exists.
2. **Async `params`.** In Next.js 16 `params` and `searchParams` are `Promise`s. Always destructure with `const { id } = await params;`.
3. **Validate request bodies with zod.** Never trust incoming JSON.
4. **Responses from route handlers** use `NextResponse.json(...)` (or a `Response` / `ReadableStream` for streaming).
5. **Middleware lives in `src/proxy.ts`** (Next.js 16 renamed `middleware.ts`). Add public paths to the `PUBLIC_PATHS` array if your new page must bypass auth.
6. **Prisma access** always goes through `prisma` from `src/lib/db.ts` — never create a second client.
7. **Client components** must start with `"use client"`. Keep server-only imports (`@/lib/db`, `@/lib/auth`, `@/lib/crypto`) out of client files.
8. **Secrets at rest** (e.g. Gateway tokens) are encrypted with `encryptSecret` from `src/lib/crypto.ts`. Never write raw tokens to the database.
9. **Tailwind tokens.** Use the project's semantic color classes (`bg-background`, `bg-surface`, `bg-surface-2`, `text-foreground`, `text-muted`, `text-accent`, `text-danger`, `border-border`). Do not hard-code hex values.
10. **Icons** come from `lucide-react`. Match the existing 16-px inline-size (`size-4`) usage.

## Templates

Three starter templates live in `templates/`:

- `templates/api-route.ts.tmpl` — authenticated API handler with zod validation.
- `templates/page.tsx.tmpl` — authenticated page inside `(app)/`.
- `templates/client-component.tsx.tmpl` — client component with the right directives and imports.

Copy the file, rename placeholders, and strip comments you no longer need.

## Adding a new **API route**

1. Create `src/app/api/<segment>/route.ts` from the API template.
2. For dynamic segments, use `[param]` folder names and `params: Promise<{ param: string }>` in the handler.
3. Add zod schemas at the top of the file (keep them local unless reused elsewhere).
4. If the route needs DB access, import `prisma` and scope every query by `userId`.
5. If the route calls the user's openclaw Gateway, use `loadUserGatewayConfig(userId)` from `@/lib/openclaw` — this handles decryption of the stored token.

## Adding a new **authenticated page**

1. Create `src/app/(app)/<segment>/page.tsx` from the page template.
2. The page is automatically wrapped by the sidebar; don't re-add it.
3. If the page needs a client-side form, split the interactive part into a `"use client"` component in `src/components/<area>/` and import it from the page.
4. If the page needs to appear in the sidebar, edit `src/components/chat/sidebar.tsx` — there is a dedicated section at the bottom for "pinned" links (Settings, logout) where you can add more.

## Adding a Prisma model

1. Edit `prisma/schema.prisma`. Keep the order: Auth.js models → chat domain → per-user settings.
2. Run `npm run db:migrate -- --name <description>` to create and apply a migration.
3. `npm run db:generate` is triggered automatically but you can run it manually if you change the generator output.
4. Regenerated Prisma code lives in `src/generated/prisma/`. Do not edit it.

## Checklist before opening a PR

- [ ] `npm run lint`
- [ ] `npm run typecheck`
- [ ] `npm run build`
- [ ] No secrets in `.env` or code — only `.env.example` is committed.
- [ ] New routes are auth-gated and validated.
- [ ] If a new model was added, the migration under `prisma/migrations/` is committed.
