# Настільний Клуб

Мультиплеєрний вебпортал для гри в класичні настільні та карткові ігри з друзями у реальному часі без реєстрації — достатньо створити кімнату та поділитися коротким кодом або посиланням.

## Можливості

- **Шашки 8×8** — класичні шашки з обов'язковим боєм, ланцюговими взяттями, перетворенням у дамку та підсвіткою допустимих ходів.
- **Підкидний Дурень (2–6 гравців)** — колода 36 карт, козир, підкидання карт іншими гравцями, «Бито» та «Забрати», автоматичний добір карт.
- **Режим глядача** — приєднання до активної партії для перегляду без втручання у хід гри (з прихованими картами рук у Дурні).
- **Панель хоста** — налаштування режиму гри та таймера ходу, старт/перезапуск партії, виключення гравців, автоматична передача прав хоста при виході.
- **Серверний таймер ходу** — синхронізований відлік часу з автопередачею/автоходом на стороні сервера.
- **Реакції в реальному часі** — швидкі емодзі-реакції з антиспам-кулдауном.
- **Надійне з'єднання** — автоматичний реконект із відновленням сесії гравця та тихе оновлення WebSocket-з'єднання кожні 50 хвилин (для обходу 60-хвилинного ліміту з'єднань Cloud Run без розриву партії).

## Структура монорепозиторію

```text
.
├── packages/
│   └── shared/       # Спільні TypeScript-типи, Zod-схеми подій та рушії ігор (Шашки, Дурень)
├── apps/
│   ├── server/       # Бекенд на Fastify 5 + Socket.IO 4 (менеджер кімнат, таймер, /health)
│   └── web/          # Фронтенд на Next.js 14 (App Router), Tailwind CSS, Framer Motion
├── Dockerfile        # Multi-stage Docker-образ бекенду для Google Cloud Run
└── pnpm-workspace.yaml
```

## Локальний запуск та тестування

Вимоги: **Node.js 24+** (або 20+) та **Corepack** (`pnpm@9.15.4`).

1. **Увімкніть Corepack та встановіть залежності:**
   ```bash
   corepack enable
   corepack pnpm install
   ```

2. **Налаштуйте змінні середовища** (за потреби скопіюйте приклади):
   ```bash
   cp apps/server/.env.example apps/server/.env
   cp apps/web/.env.example apps/web/.env.local
   ```

3. **Запустіть бекенд і фронтенд у двох терміналах:**
   ```bash
   corepack pnpm dev:server   # http://localhost:8080 (healthcheck: /health)
   corepack pnpm dev:web      # http://localhost:3000
   ```

4. **Перевірка типів, тести та збірка:**
   ```bash
   corepack pnpm typecheck
   corepack pnpm test
   corepack pnpm build
   ```

## Деплой бекенду на Google Cloud Run ($0/міс)

`Dockerfile` у корені репозиторію збирає мінімальний production-образ на `node:24-alpine` (< 90 МБ) лише з `@boardgame/server` та `@boardgame/shared`.

Налаштування для вкладення в безкоштовний рівень Cloud Run (always-free tier у `us-east1`, один інстанс для збереження кімнат у пам'яті, scale-to-zero при простої, 60-хвилинний таймаут для WebSocket):

```bash
gcloud run deploy boardgame-server \
  --source . \
  --region us-east1 \
  --allow-unauthenticated \
  --port 8080 \
  --min-instances 0 \
  --max-instances 1 \
  --memory 256Mi \
  --timeout 3600 \
  --set-env-vars "CORS_ORIGIN=https://<your-frontend>.vercel.app"
```

Після деплою перевірте працездатність через `GET https://<cloud-run-url>/health`.

> **Примітка:** Якщо потрібно дозволити кілька доменів (наприклад, продакшн + preview), передайте їх у `CORS_ORIGIN` через кому.

## Локальний запуск у Docker

`docker compose` збирає два production-образи: backend (`Dockerfile`) та сайт (`apps/web/Dockerfile`). Для локальної перевірки запустіть із кореня репозиторію:

```bash
docker compose up --build
```

Сайт буде доступний на `http://localhost:3000`, backend — на `http://localhost:8080` (`/health`). Щоб зупинити контейнери, натисніть `Ctrl+C` або виконайте `docker compose down`.

За замовчуванням клієнт підключається до `http://localhost:8080`. Для іншого домену задайте `NEXT_PUBLIC_SERVER_URL` і `CORS_ORIGIN` у кореневому `.env` **до збірки образів**.

## Деплой фронтенду на Vercel

1. Імпортуйте репозиторій у [Vercel](https://vercel.com/).
2. У налаштуваннях проєкту вкажіть **Root Directory**: `apps/web`.
   Файл `apps/web/vercel.json` автоматично збере `@boardgame/shared` перед збіркою `@boardgame/web`.
3. Додайте змінну середовища:
   - `NEXT_PUBLIC_SERVER_URL` = `https://<your-cloud-run-service>.a.run.app`
4. Запустіть деплой та оновіть `CORS_ORIGIN` на Cloud Run, вказавши отриманий URL від Vercel.
