# Playbook: add a route / page / API endpoint

Use this when the user asks for something like:

- "add a page at `/skills` that lists installed skills"
- "add an API route `POST /api/regenerate` that re-runs the last assistant message"
- "add a settings field for the default model"

## Required context

Always read these first, in this order:

1. `AGENTS.md` — repo-wide rules (Next.js 16 breaking changes).
2. `.agents/skills/adding-routes/SKILL.md` — conventions for this project.
3. `templates/api-route.ts.tmpl` and/or `templates/page.tsx.tmpl` — copy-ready scaffolds.
4. `src/proxy.ts` — to decide whether the new route is auth-gated (it is, unless explicitly public).

## Steps

1. **Plan in one paragraph.** Decide: page? API route? both? which Prisma models are touched?
2. **Scaffold from the template.** Copy the relevant `templates/*.tmpl` into its destination and remove placeholder comments.
3. **Wire data access.** If the feature needs the DB, use `prisma` from `@/lib/db`. Scope queries by `session.user.id`.
4. **Wire Gateway access (if applicable).** Use `loadUserGatewayConfig(userId)` and `chatCompletion()` from `@/lib/openclaw`. For streaming, follow the pattern in `src/app/api/chat/route.ts`.
5. **Client components.** Split interactive UI into `"use client"` components under `src/components/`. Do not import server-only modules from them.
6. **Navigation.** If the page should appear in the sidebar, edit `src/components/chat/sidebar.tsx`. Otherwise link to it from the relevant page.
7. **Prisma changes.** If new fields/models are needed:
   - edit `prisma/schema.prisma`
   - run `npm run db:migrate -- --name <slug>`
   - commit the generated migration file.
8. **Validate locally, in this order:**
   - `npm run lint`
   - `npm run typecheck`
   - `npm run build`
9. **Smoke test** `npm run dev` — sign in, hit the new page/route, confirm behaviour.
10. **PR.** Use the repo's PR template; mention the route path, the Prisma migration (if any), and any new env vars in the description.

## Checklist (paste into PR description)

- [ ] Auth check in every new page/route
- [ ] Zod validation for all request bodies
- [ ] No raw secrets written to the DB (use `encryptSecret`)
- [ ] Tailwind uses semantic tokens, no hex colors
- [ ] Prisma migration committed (if schema changed)
- [ ] `npm run lint && npm run typecheck && npm run build` all green

## Anti-patterns to avoid

- Creating a second `PrismaClient`. There is one in `src/lib/db.ts`; import it.
- Using `middleware.ts`. It was renamed to `proxy.ts` in Next.js 16.
- Assuming `params` is synchronous. It is a `Promise` — always `await` it.
- Putting `"use server"` at the top of a route handler. Route handlers are already server-only; `"use server"` is for Server Actions.
- Importing `@/lib/db` from a `"use client"` file.
