# OpenClaw WebUI

Веб-клиент в стиле ChatGPT для [openclaw/openclaw](https://github.com/openclaw/openclaw).

- Вход по email через magic link.
- Чат с потоковым (streaming) ответом от вашего собственного openclaw Gateway.
- История диалогов хранится локально (SQLite).
- URL и токен Gateway шифруются на каждого пользователя.

## Стек

- **Next.js 16** (App Router, Turbopack) + **TypeScript** + **Tailwind v4** + **UI-примитивы в стиле shadcn**
- **Auth.js v5** (email magic link; адаптер сессий через Prisma)
- **Prisma 7** + **SQLite** (на Postgres переключается заменой datasource и адаптера)
- **BFF** к openclaw Gateway по OpenAI-совместимому контракту `/v1/chat/completions` поверх SSE
- **`lucide-react`** — иконки, **`react-markdown`** + **`rehype-highlight`** — рендер ответов

## Быстрый старт

```bash
cp .env.example .env
# Сгенерировать AUTH_SECRET и ENCRYPTION_KEY (по 32 байта в base64):
echo "AUTH_SECRET=$(openssl rand -base64 32)" >> .env
echo "ENCRYPTION_KEY=$(openssl rand -base64 32)" >> .env

npm install          # postinstall запустит `prisma generate`
npm run db:migrate   # применить миграции к ./dev.db
npm run dev
```

Откройте http://localhost:3000, введите email и **посмотрите в терминал** — пока SMTP не настроен, magic-link печатается прямо в консоль сервера, так что можно залогиниться сразу же без внешних сервисов.

После входа:

1. Зайдите в **Settings** (`/settings`).
2. Введите URL вашего openclaw Gateway (например, `https://gateway.example.com`) и, если нужно, bearer-токен.
3. Возвращайтесь в чат и пишите сообщения.

## Переменные окружения

| Переменная | Обязательна | Назначение |
| --- | --- | --- |
| `DATABASE_URL` | да | Строка подключения к SQLite. По умолчанию: `file:./dev.db`. |
| `AUTH_SECRET` | да | Ключ шифрования сессий Auth.js. Сгенерировать: `openssl rand -base64 32`. |
| `ENCRYPTION_KEY` | да | 32-байтный base64-ключ для шифрования токенов Gateway в БД. |
| `AUTH_EMAIL_SERVER` | нет | SMTP URL, например `smtp://user:pass@smtp.example.com:587`. Если не задан — magic link пишется в консоль сервера (dev). |
| `AUTH_EMAIL_FROM` | нет | Адрес отправителя для писем с magic link. |
| `NEXT_PUBLIC_DEFAULT_GATEWAY_URL` | нет | Подсказка-плейсхолдер в Settings. |

## Скрипты

- `npm run dev` — dev-сервер с HMR.
- `npm run build` — production-сборка.
- `npm run start` — запуск production-сборки.
- `npm run lint` — ESLint (правила Next.js + TypeScript).
- `npm run typecheck` — `tsc --noEmit`.
- `npm run db:migrate` — `prisma migrate dev`.
- `npm run db:generate` — пересобрать Prisma-клиент.

## Структура проекта

```
src/
  app/
    layout.tsx              ← корневой html/body, шрифты, globals
    login/page.tsx          ← форма входа по magic link
    (app)/                  ← layout для авторизованных (сайдбар + основная область)
      layout.tsx
      page.tsx              ← редирект на последний или новый диалог
      c/[id]/page.tsx       ← один диалог
      settings/page.tsx     ← URL и токен Gateway
    api/
      auth/[...nextauth]/   ← обработчики Auth.js
      conversations/        ← CRUD по диалогам
      chat/route.ts         ← POST: SSE-стриминг прокси к Gateway
      settings/route.ts     ← GET/PUT настроек Gateway пользователя
  components/
    chat/                   ← Sidebar, ChatView, MessageBubble, Markdown
    settings/               ← SettingsForm
    ui/                     ← примитивы Button, Input, Textarea
  lib/
    auth.ts                 ← конфигурация NextAuth v5
    db.ts                   ← синглтон Prisma-клиента
    openclaw.ts             ← клиент Gateway + парсер SSE
    crypto.ts               ← AES-256-GCM шифрование токенов
    utils.ts                ← хелпер `cn()`
  proxy.ts                  ← Next.js 16 proxy (бывший middleware) — auth-гейт всех страниц
  generated/prisma/         ← вывод Prisma-клиента (в .gitignore)
  types/next-auth.d.ts      ← расширение типов сессии

prisma/
  schema.prisma             ← модели Auth.js + чата + UserSettings
  migrations/               ← закоммиченная история миграций

templates/                  ← шаблоны для плейбука "Add route"
.agents/skills/             ← скиллы для Devin / Claude / других агентов
```

## Добавление нового роута или страницы

В `.agents/skills/adding-routes/SKILL.md` описаны точные конвенции проекта для новых роутов и страниц, включая шаблоны из `templates/`. Devin-плейбук `.devin/playbooks/add-route.md` превращает это в one-shot-автоматизацию: достаточно указать агенту на этот плейбук и одной фразой описать задачу, например *«добавь страницу `/skills`, которая показывает установленные у пользователя скиллы из Gateway»*.

## Замечания

- BFF чата по умолчанию говорит по OpenAI-совместимому стримингу `/v1/chat/completions`. Если ваш Gateway использует другой эндпоинт или формат — поправьте `src/lib/openclaw.ts#chatCompletion()`, остальной пайплайн транспортно-нейтрален.
- Auth по умолчанию — только email. Чтобы добавить Google/GitHub, добавьте провайдера в `src/lib/auth.ts` и задайте соответствующие `AUTH_<PROVIDER>_ID` / `_SECRET`.
- В dev режиме адаптер `@prisma/adapter-better-sqlite3` обязателен — Prisma 7 больше не поддерживает старый драйвер SQLite напрямую.
