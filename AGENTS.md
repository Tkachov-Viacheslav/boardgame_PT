# Інструкції та архітектура проєкту для ШІ-агентів

**PIXEL TABLE SPACE** — мультиплеєрний вебпортал настільних і карткових ігор без реєстрації (8 ігор: `checkers`, `chess`, `battleship`, `backgammon`, `domino`, `memory`, `durak`, `uno`).

> **Мова інтерфейсу та помилок:** увесь UI, підказки, тексти правил і повідомлення про помилки мають бути **українською мовою** (`uk`, суфікс `*Uk` у полях на кшталт `reasonUk`, `errorUk`, `titleUk`). Кореневий `<html lang="uk">` у [layout.tsx](file:///d:/programming/boardgame_PT/apps/web/src/app/layout.tsx).

---

## 1. Стек і структура монорепозиторію (`pnpm` workspaces)

Монорепозиторій об'єднує 3 пакети: спільний рушій/протокол (`packages/shared`), бекенд (`apps/server`) і фронтенд (`apps/web`).

```text
.
├── packages/
│   └── shared/                     # @boardgame/shared — спільні типи, Zod-протокол, рушії ігор (tsup + Vitest)
│       └── src/
│           ├── index.ts            # Головний експорт пакета
│           ├── types.ts            # GAME_IDS, GamePlugin, RoomStateView, DrawOfferView, GameResult
│           ├── protocol.ts         # Zod-схеми й типи Socket.IO подій (CLIENT_EVENT_SCHEMAS)
│           └── games/
│               ├── index.ts        # GAME_REGISTRY (реєстрація всіх 8 GamePlugin)
│               └── <gameId>/       # Модуль гри (types, board/deck, rules, bot, view, index, *.test.ts)
├── apps/
│   ├── server/                     # @boardgame/server — Fastify 5 + Socket.IO 4 (кімнати в RAM, Vitest)
│   │   └── src/
│   │       ├── index.ts            # Точка входу CLI (:8080 за замовчуванням), graceful shutdown
│   │       ├── server.ts           # Fastify, /health, CORS, ініціалізація Socket.IO
│   │       ├── socket-handlers.ts  # Прив'язка клієнтських подій із Zod-валідацією
│   │       ├── room-manager.ts     # Менеджер кімнат, TTL порожніх кімнат
│   │       ├── room-session.ts     # Стан кімнати, перепідключення за sessionToken, ролі, налаштування
│   │       ├── room-match.ts       # Життєвий цикл партії, таймер, здача, пропозиція нічиєї
│   │       ├── room-participants.ts # Ростер учасників, хост, таймер автопередачі хоста
│   │       ├── room-types.ts       # RoomDomainError, константи таймаутів і інтерфейси сесії
│   │       ├── turn-timer.ts       # Серверний таймер ходу
│   │       └── __tests__/          # Інтеграційні та юніт-тести (turn-timer, room-session, socket-server)
│   └── web/                        # @boardgame/web — Next.js 14.2 (App Router), React 18.3, Tailwind CSS 3.4
│       ├── next.config.mjs         # transpilePackages: ['@boardgame/shared'], optimizePackageImports
│       ├── tailwind.config.ts      # Токени палітри й шрифтів
│       ├── public/
│       │   ├── pixel-table-emblem.png  # Емблема порталу (PNG-8)
│       │   ├── games/              # Іконки ігор у WebP (*.webp)
│       │   └── owls/               # Піксельна графіка (PNG-8): stickers/ і memory/
│       └── src/
│           ├── app/
│           │   ├── layout.tsx      # Кореневий layout, шрифти Literata + Manrope
│           │   ├── globals.css     # CSS-змінні палітри й keyframe-анімації
│           │   ├── page.tsx        # Головна (карусель + список ігор, динамічні модалки)
│           │   ├── icon.png        # Фавікон (PNG-8)
│           │   └── room/[code]/page.tsx # Екран кімнати (лобі / ігровий стіл / меню)
│           ├── components/
│           │   ├── portal/         # CatalogCards, MobileSpotlightCarousel, CreateRoomModal, PortalHeader
│           │   ├── room/           # RoomTopBar, HostDrawer, RoomLobbyView, LobbySettingsPanel, RoomBanners, ReactionBar, GameResultModal
│           │   ├── shared/         # GameRulesModal
│           │   └── games/          # GameTableSlot (next/dynamic) + підпапки <gameId>/
│           ├── hooks/              # useRoomSocket, useRoomActions, useRoomFeedback, useTurnCountdown, useSoundSettings
│           └── lib/                # gameCatalog.ts, gameRules.ts, socketClient.ts, session.ts, sound.ts, clipboard.ts
```

---

## 2. Матриця ігор і базові доменні константи

У каталозі ([gameCatalog.ts](file:///d:/programming/boardgame_PT/apps/web/src/lib/gameCatalog.ts)) ігри впорядковані за зростанням максимальної кількості гравців (`CATALOG_GAME_ORDER`):

| `gameId` | Назва (UI) | Гравців | Поля `gameConfig` та режими |
| --- | --- | --- | --- |
| `checkers` | Шашки | 2 | `{ giveaway: boolean }` — Класичні або Піддавки |
| `chess` | Шахи | 2 | `{}` — правила ФІДЕ (рокіровка, взяття на проході, перетворення пішака) |
| `battleship` | Морський бій | 2 | `{}` — поле 10×10, 10 кораблів, заборона дотику по діагоналі |
| `backgammon` | Нарди | 2 | `{ variant: 'short' \| 'long' }` — Короткі або Довгі нарди |
| `domino` | Доміно | 2–4 | `{}` — 28 кісточок (0–6), по 7 кожному, базар, «риба» |
| `memory` | Меморі | 2–4 | `{}` — 16 карток (8 пар піксельних сов) |
| `durak` | Дурень | 2–6 | `{ transferable: boolean, deckSize: 36 \| 52, teamMode: boolean, neighborsOnly: boolean, jokers: boolean }` (`jokers` доступні лише при `deckSize: 52`) |
| `uno` | УНО | 2–8 | `{ stacking: boolean, sevenZero: boolean, drawUntilPlayable: boolean, jumpIn: boolean }` |

**Доменні константи ([types.ts](file:///d:/programming/boardgame_PT/packages/shared/src/types.ts)):**
- `TURN_TIMER_OPTIONS`: `[0, 30, 60, 90]` (секунди; `0` — без таймера).
- `PARTICIPANT_ROLES`: `['player', 'spectator']`.
- `ROOM_STATUSES`: `['lobby', 'playing', 'finished']`.
- `REACTION_EMOJIS`: 12 фіксованих реакцій (відповідають стікерам у `public/owls/stickers/`).

---

## 3. Правило «Framework-first» для ігор (`GamePlugin`)

Усі настільні та карткові ігри розробляються **виключно** через спільний інтерфейс `GamePlugin<TConfig, TState, TMove, TView>` у [`types.ts`](file:///d:/programming/boardgame_PT/packages/shared/src/types.ts), а не локально на клієнті чи в окремих серверних обробниках. Клієнт отримує лише відфільтровану проєкцію `TView` (прихована інформація суперника — карти в руці, розставлені кораблі тощо — ніколи не передається).

### Чекліст додавання або зміни гри
1. **`packages/shared`**:
   - Додати `gameId` у `GAME_IDS` ([types.ts](file:///d:/programming/boardgame_PT/packages/shared/src/types.ts)).
   - Реалізувати плагін у `packages/shared/src/games/<gameId>/`:
     - `types.ts` — конфіг, стан, ходи, клієнтський view;
     - модулі логіки/дошки/колоди — чисті детерміновані функції;
     - `bot.ts` — реалізація `applyTimeoutOrSkip` при спливанні таймера або форс-скіпі;
     - `view.ts` — побудова `TView` для конкретного гравця чи глядача;
     - `index.ts` — збірка `GamePlugin`;
     - `<gameId>.test.ts` — юніт-тести Vitest на правила, виграш, нічию, таймаути.
   - Зареєструвати плагін у `GAME_REGISTRY` ([games/index.ts](file:///d:/programming/boardgame_PT/packages/shared/src/games/index.ts)) та реекспортувати потрібні типи в [src/index.ts](file:///d:/programming/boardgame_PT/packages/shared/src/index.ts).
2. **Обов'язкова збірка після будь-яких змін у `packages/shared`**:
   - Запустити `corepack pnpm --filter @boardgame/shared build`, інакше `@boardgame/server` використовуватиме застарілий `dist/`.
3. **`apps/web`**:
   - Додати метадані й позицію в `CATALOG_GAME_ORDER` / `CATALOG_GAMES` та режимні бейджі в `getRoomModeBadgesUk` ([gameCatalog.ts](file:///d:/programming/boardgame_PT/apps/web/src/lib/gameCatalog.ts)).
   - Додати правила й опис режимів у `GAME_RULES` ([gameRules.ts](file:///d:/programming/boardgame_PT/apps/web/src/lib/gameRules.ts)).
   - За потреби додати керування параметрами `gameConfig` у [`CreateRoomModal.tsx`](file:///d:/programming/boardgame_PT/apps/web/src/components/portal/CreateRoomModal.tsx) та [`LobbySettingsPanel.tsx`](file:///d:/programming/boardgame_PT/apps/web/src/components/room/LobbySettingsPanel.tsx).
   - Створити UI-компоненти столу в `apps/web/src/components/games/<gameId>/` і підключити їх через `loadTable` (`next/dynamic(..., { ssr: false })`) у [`GameTableSlot.tsx`](file:///d:/programming/boardgame_PT/apps/web/src/components/games/GameTableSlot.tsx).
   - Покласти іконку гри у форматі `.webp` в `apps/web/public/games/<gameId>.webp` і додати в `GAME_ICON_SRC` у [`CatalogCards.tsx`](file:///d:/programming/boardgame_PT/apps/web/src/components/portal/CatalogCards.tsx).

---

## 4. Socket.IO протокол і механіка кімнат

Усі вхідні події від клієнта обов'язково проходять валідацію за Zod-схемами з `CLIENT_EVENT_SCHEMAS` у [`protocol.ts`](file:///d:/programming/boardgame_PT/packages/shared/src/protocol.ts).

### Події протоколу
- **`ClientToServerEvents` (15 подій):**
  - Кімната: `room:create`, `room:join`, `room:leave`, `room:reaction`.
  - Партія: `game:start`, `game:restart`, `game:move`, `game:resign`, `game:offerDraw`, `game:respondDraw`.
  - Керування хоста: `host:togglePause`, `host:forceSkip`, `host:setRole`, `host:transferHost`, `host:updateSettings`.
- **`ServerToClientEvents` (4 події):**
  - `room:state` — персоналізований знімок `RoomStateView` для кожного сокета (учасника/глядача);
  - `room:reaction` — трансляція емодзі/стікера в кімнату;
  - `room:notice` — системні інформаційні сповіщення українською;
  - `room:error` — помилка домену/валідації з кодом і `errorUk`.

### Чекліст додавання нової Socket.IO події
1. Описати Zod-схему і додати подію в `ClientToServerEvents` + `CLIENT_EVENT_SCHEMAS` ([protocol.ts](file:///d:/programming/boardgame_PT/packages/shared/src/protocol.ts)).
2. Перезібрати `@boardgame/shared`.
3. Реалізувати логіку ланцюжком: `RoomMatch` / `RoomSession` → `RoomManager` → `registerSocketHandlers` ([socket-handlers.ts](file:///d:/programming/boardgame_PT/apps/server/src/socket-handlers.ts)).
4. Додати метод відправки на клієнті в [`useRoomActions.ts`](file:///d:/programming/boardgame_PT/apps/web/src/hooks/useRoomActions.ts).

### Серверні та клієнтські інваріанти
- **Кімнати зберігаються лише в RAM:** персистентної БД немає; перезапуск сервера очищає активні кімнати.
- **Повернення в лобі (`game:restart`):** подія переводить кімнату назад у статус `'lobby'` (скидає дошку, дозволяє змінити склад/налаштування), а не запускає автоматично нову партію.
- **Стійкість таймерів:** `handleTimerExpired` у [`room-match.ts`](file:///d:/programming/boardgame_PT/apps/server/src/room-match.ts) та інші асинхронні таймери повинні перехоплювати винятки через `try/catch`, щоб не впав увесь процес сервера.
- **Автопередача хоста та спам-ліміти ([room-types.ts](file:///d:/programming/boardgame_PT/apps/server/src/room-types.ts)):**
  - `DEFAULT_HOST_TRANSFER_DELAY_MS` — `90_000` мс (90 с) після відключення хоста до автоматичної передачі прав хоста іншому учаснику.
  - `DEFAULT_REACTION_COOLDOWN_MS` — `2_000` мс (2 с) паузи між реакціями одного учасника.
  - Порожні кімнати видаляються за `DEFAULT_EMPTY_ROOM_TTL_MS`.
- **Клієнтська сесія і перепідключення ([session.ts](file:///d:/programming/boardgame_PT/apps/web/src/lib/session.ts), [socketClient.ts](file:///d:/programming/boardgame_PT/apps/web/src/lib/socketClient.ts)):**
  - У `localStorage` зберігаються `boardgame_session_token` та `boardgame_nickname` (для відновлення місця гравця після оновлення сторінки або розриву мережі).
  - При створенні кімнати з головної сторінки стан передається на `/room/[code]` через in-memory `CreatedRoomHandoff` (дійсний 15 с для того ж `socket.id`).
  - `SILENT_REFRESH_MS` (`50 * 60 * 1000` — 50 хв): клієнт проактивно перепідключає сокет без тривожних тостів для уникнення розривів довгих з'єднань проксі-серверами; `ACK_TIMEOUT_MS` — `8_000` мс.
  - `resolveServerUrl()` використовує `NEXT_PUBLIC_SERVER_URL`, а за його відсутності підставляє поточний `window.location.hostname:8080`.
  - Для звуків та буфера обміну використовувати готові утиліти [`sound.ts`](file:///d:/programming/boardgame_PT/apps/web/src/lib/sound.ts) і [`clipboard.ts`](file:///d:/programming/boardgame_PT/apps/web/src/lib/clipboard.ts).

---

## 5. Дизайн-система та UI-стандарти

Портал використовує теплу «дерев'яну / настільну» палітру. Нові екрани й компоненти повинні використовувати наявні токени замість довільних кольорів.

### Кольори та шрифти ([tailwind.config.ts](file:///d:/programming/boardgame_PT/apps/web/tailwind.config.ts), [globals.css](file:///d:/programming/boardgame_PT/apps/web/src/app/globals.css))
- **Токени Tailwind і CSS-змінні:**
  - `canvas` (`--bg-canvas`): `#F6F1E7` — основний фон сторінки;
  - `surface` (`--bg-surface`): `#FFFDF8` — картки та модалки;
  - `table` (`--bg-table`): `#EAE0CE` — підкладка ігрового столу;
  - `felt` (`--bg-felt`): `#DDE5D7` — сукно карткових столів;
  - `borderWarm` (`--border-warm`): `#E2D6C1` — межі та розділювачі;
  - `textPrimary` (`--text-primary`): `#3A2C20` — основний текст;
  - `textMuted` (`--text-muted`): `#7A6A58` — другорядний текст;
  - `terracotta` (`--terracotta`): `#C45D3E` — основний акцент / CTA;
  - `olive` (`--olive`): `#56704F` — вторинний природний акцент;
  - `boardDark` (`--board-dark`): `#8F6A4A` та `boardLight` (`--board-light`): `#EFE3CE` — клітинки шахівниць/дощок.
- **Шрифти ([layout.tsx](file:///d:/programming/boardgame_PT/apps/web/src/app/layout.tsx)):** `Literata` (`--font-literata`, класи `font-serif` / `font-display`) для заголовків та `Manrope` (`--font-manrope`, клас `font-sans`) для UI; обидва підключені з `subsets: ['latin', 'cyrillic']`.
- **CSS-анімації ([globals.css](file:///d:/programming/boardgame_PT/apps/web/src/app/globals.css)):** `spotlight-in-next`, `spotlight-in-prev` (карусель на головній), `timer-shake` (попередження таймера), `dice-tumble` (кидок кубиків у нардах); для всіх анімацій підтримується `@media (prefers-reduced-motion: reduce)`.

### Мобільна ергономіка кімнати
- **Кнопка реакцій (`ReactionBar`):** закріплена у лівому нижньому куті (`fixed bottom-2.5 left-2.5`). Нижня панель кожної гри на мобільних екранах (`< sm`) **повинна мати відступ** (`pl-12`, `pl-14`, `ml-12` або `pb-12`), щоб плаваюча кнопка не перекривала елементи керування або карти.
- **Верхня панель (`RoomTopBar`) і меню шестерні (`HostDrawer`):** код кімнати в `RoomTopBar` на вузьких екранах прихований (`hidden md:inline-flex`), але завжди доступний разом із налаштуваннями, здачею та пропозицією нічиєї у виїзному меню шестерні (`HostDrawer`).

---

## 6. Продуктивність, ресурси та якість коду

- **Графіка та медіа:**
  - Іконки ігор у `apps/web/public/games/` — у форматі `WebP`.
  - Піксельна графіка (стікери `public/owls/stickers/`, картки меморі `public/owls/memory/`, емблема `public/pixel-table-emblem.png`, `src/app/icon.png`) — у форматі `PNG-8` із палітрою.
  - Усі теги `<img>` повинні мати явні атрибути `width` та `height` для запобігання CLS.
- **Розділення бандлів (Code Splitting):**
  - Усі важкі модальні вікна та ігрові столи повинні завантажуватися ліниво через `next/dynamic(..., { ssr: false })` (див. [`GameTableSlot.tsx`](file:///d:/programming/boardgame_PT/apps/web/src/components/games/GameTableSlot.tsx) та [`page.tsx`](file:///d:/programming/boardgame_PT/apps/web/src/app/page.tsx)).
  - **Заборонено** імпортувати `framer-motion` у стартовий бандл головної сторінки `/` (для каруселі використовуються легкі CSS-анімації).
  - У `next.config.mjs` увімкнено `transpilePackages: ['@boardgame/shared']` та `experimental: { optimizePackageImports: ['lucide-react', 'framer-motion'] }`.
- **Чистий код (Clean Code):**
  - Короткі функції з однією відповідальністю (орієнтир до 30–50 рядків), компактні файли (одна головна сутність на файл), довжина рядка 80–120 символів.
  - Сувора типізація TypeScript: без `any` та неявних типів.
  - Мінімальні точкові зміни без фіктивних заглушок (`TODO`); при зміні бізнес-логіки обов'язково оновлювати або додавати юніт-тести Vitest.

---

## 7. Локальні змінні середовища та робочі команди

### Локальні змінні середовища (`.env`)
- **`@boardgame/server`** ([apps/server/src/index.ts](file:///d:/programming/boardgame_PT/apps/server/src/index.ts)):
  - `PORT` (за замовчуванням `8080`);
  - `HOST` (за замовчуванням `'0.0.0.0'`);
  - `CORS_ORIGIN` (за замовчуванням `true` — дозволяє запити з будь-якого origin у локальній розробці; підтримує список через кому через `parseCorsOrigin`).
- **`@boardgame/web`** ([apps/web/src/lib/socketClient.ts](file:///d:/programming/boardgame_PT/apps/web/src/lib/socketClient.ts)):
  - `NEXT_PUBLIC_SERVER_URL` (необов'язково локально; за відсутності клієнт підключається до `http(s)://<hostname>:8080`).

### Команди (Windows PowerShell 5.1)
> У PowerShell 5.1 використовувати `;` замість `&&`, вимикати інтерактивний запит Corepack і запускати команди через `corepack pnpm`.

```powershell
$env:COREPACK_ENABLE_DOWNLOAD_PROMPT='0'

# Тести Vitest
corepack pnpm --filter @boardgame/shared test
corepack pnpm --filter @boardgame/server test

# Збірка @boardgame/shared (обов'язково після будь-яких змін у shared перед тестом/запуском server)
corepack pnpm --filter @boardgame/shared build

# Перевірка типів TypeScript
corepack pnpm --filter @boardgame/server typecheck
corepack pnpm --filter @boardgame/web typecheck

# Локальний запуск у dev-режимі
corepack pnpm dev:server   # Fastify + Socket.IO на http://localhost:8080 (перевірка /health)
corepack pnpm dev:web      # Next.js на http://localhost:3000
```

**Критичні застереження при локальній розробці:**
1. **Не запускати `corepack pnpm --filter @boardgame/web build` одночасно з активним `next dev`:** `next build` перезаписує директорію `.next/`, через що dev-сервер падає або віддає биті чанки.
2. **Після правок у `packages/shared`:** виконати `corepack pnpm --filter @boardgame/shared build` і перезапустити `dev:server`, щоб сервер підхопив оновлений `dist/`.
