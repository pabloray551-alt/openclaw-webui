<!-- BEGIN:nextjs-agent-rules -->
# Это НЕ тот Next.js, который вы знаете

В этой версии есть breaking changes — API, конвенции и структура файлов могут отличаться от того, что есть в ваших обучающих данных. Перед тем как писать код, прочитайте соответствующий гайд в `node_modules/next/dist/docs/`. Учитывайте deprecation-уведомления.
<!-- END:nextjs-agent-rules -->

## Заметки по проекту

Этот репозиторий — **OpenClaw WebUI**, веб-клиент в стиле ChatGPT для [openclaw/openclaw](https://github.com/openclaw/openclaw).

- **Стек:** Next.js 16 (App Router, Turbopack) + TS + Tailwind v4 + Auth.js v5 + Prisma 7 (SQLite через `@prisma/adapter-better-sqlite3`).
- **Auth:** только email magic link. В dev ссылка печатается в консоль сервера (SMTP не нужен).
- **Middleware переименован:** файл называется `src/proxy.ts`, а не `middleware.ts`.
- **`params` — это Promise:** `params: Promise<{ id: string }>` — всегда `await` перед деструктуризацией.
- **Prisma — новый генератор v7.** Клиент находится в `@/generated/prisma/client` и требует адаптер (`PrismaBetterSqlite3`) в конструкторе. Никогда не создавайте второй `PrismaClient` — импортируйте `prisma` из `@/lib/db`.
- **Секреты в БД:** токены Gateway шифруются AES-256-GCM с использованием `ENCRYPTION_KEY`. См. `src/lib/crypto.ts`. Никогда не сохраняйте сырые токены.
- **Конвенции скаффолда:** см. `.agents/skills/adding-routes/SKILL.md` и шаблоны в `templates/`.
- **One-shot автоматизация для новых роутов/страниц:** `.devin/playbooks/add-route.md`.

## Перед открытием PR

Запустите по порядку и убедитесь, что все три прошли:

```bash
npm run lint
npm run typecheck
npm run build
```

Закоммитьте все миграции Prisma в `prisma/migrations/`. Никогда не коммитьте `.env` или `dev.db`.
