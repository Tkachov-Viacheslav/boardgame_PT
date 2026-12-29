# AGENTS.md — PIXEL TABLE SPACE

Мультиплеєрний вебпортал настільних/карткових ігор (19 ігор, кімнати без реєстрації, AI-боти, опційна авторизація через Discord/Supabase, друзі й онлайн-присутність, унікальні `@handle` і публічні профілі `/u/<handle>`, улюбленці профілю, турніри 1 на 1 та адмін-панель). Увесь UI, правила й помилки — **українською (`uk`, поля `*Uk`, `<html lang="uk">`)**.

## 1. Монорепозиторій (`pnpm` 10 workspaces, TypeScript 6)
- `packages/shared` (`@boardgame/shared`, `tsdown` + Vitest 5 + Zod 4): `src/types.ts` (`GAME_IDS`, `GamePlugin`, `RoomStateView`, `DrawOfferView`, `GameResult`), `src/bot-types.ts` (`BOT_DIFFICULTIES`, `BOT_SUPPORTED_GAME_IDS`, `BotDecisionContext`, `BotMatchMemory`), `src/protocol.ts` (`CLIENT_EVENT_SCHEMAS`), `src/games/index.ts` (`GAME_REGISTRY`), `src/games/<id>/` (`types`, логіка, `bot.ts`, `view.ts`, `index.ts`, `*.test.ts`), `src/tournament/` (`types.ts`, `protocol.ts`, `bracket.ts`, `bracket.test.ts`).
- `apps/server` (`@boardgame/server`, Fastify 5 + Socket.IO 4 + `tsdown`, RAM-кімнати й турніри, Vitest 5): `src/index.ts` (CLI `:8080`), `server.ts` (`/health`, `/rooms/public`, `/rooms/:code/status`, `/tournaments/:code/status`, `/admin/*`, CORS, rate-limit), `http-rate-limit.ts`, `keep-alive.ts`, `socket-handlers.ts`, `socket-handler-utils.ts`, `tournament-socket-handlers.ts`, `session-manager-utils.ts`, `room-manager.ts`, `room-session.ts` + `room-session-{helpers,match-actions,seating,settings,teams-bots,view}.ts`, `room-match.ts`, `room-participants.ts`, `room-types.ts`, `bot-orchestrator.ts`, `presence-manager.ts`, `tournament-manager.ts`, `tournament-session.ts` + `tournament-session-{helpers,view}.ts`, `tournament-match.ts`, `tournament-match-coordinator.ts`, `tournament-participants.ts`, `tournament-types.ts`, `admin-routes.ts`, `admin-activity-log.ts`, `admin-error-log.ts`, `admin-stats-collector.ts`, `admin-types.ts`, `posthog-service.ts`, `supabase-service.ts`, `turn-timer.ts`, `reaction-plugin.ts`, `smishno-deck.ts`, `investigation-deck.ts`, `__tests__/`.
- `apps/web` (`@boardgame/web`, Next.js 16 App Router, React 19, Tailwind CSS 4, `motion`, Vitest 5): `src/app/` (`layout.tsx`, `globals.css`, `page.tsx`, `error.tsx`, `global-error.tsx`, `robots.ts`, `sitemap.ts`, `llms.txt/route.ts`, `api/active-server/route.ts`, `api/ai/site-data/route.ts`, `room/[code]/{layout,loading,error,page}.tsx`, `tournament/[code]/{layout,loading,page}.tsx`, `admin/page.tsx`, `auth/callback/page.tsx`), `src/components/` (`admin/`, `auth/`, `portal/`, `room/`, `tournament/`, `pet/` — інтерактивні улюбленці, `seasonal/` — сезонні ефекти, `stickers/`, `shared/`, `ui/`, `games/GameTableSlot.tsx` + `<id>/`), `src/hooks/` (`useRoomSocket`, `useRoomActions`, `useRoomFeedback`, `useRoomIdleDisconnect`, `useTournamentSocket`, `useTurnCountdown`, `useSoundSettings`, `useImageQuality`, `usePortalAvailability`, `useTheme`), `src/lib/` (`gameCatalog.ts`, `gamePlayStats.ts`, `gameRules.ts`, `gameRulesConfig.ts`, `game-rules/`, `socketClient.ts`, `tournamentClient.ts`, `adminClient.ts`, `supabaseClient.ts`, `supabaseLazy.ts`, `authToken.ts`, `posthogClient.ts`, `serverUrl.ts`, `roomMetadata.ts`, `shareResult.ts`, `shareResultImage.ts`, `session.ts`, `sound.ts`, `audioEngine.ts`, `theme.ts`, `seasonalTheme.ts`, `reactionStickers.ts`, `imageQuality.ts`, `clipboard.ts`).
- `supabase/migrations/`: SQL-міграції профілів, статистики з серіями перемог, історії матчів, турнірних кубків, погодинної статистики сервера, feature flags (`app_runtime_settings`), дружби (`friendships`), `@handle` (`profile_handle`) та вибору й налаштувань улюбленців (`selected_pet`, `capybara`, `loon`, `cat`, `beaver`, `horse`).
- `e2e/` + `playwright.config.ts`: E2E-сценарії Playwright (`room-lifecycle.spec.ts`, `tournament-lifecycle.spec.ts`, `new-games.spec.ts`, `public-profile-and-ai-data.spec.ts`).

## 2. Ігри (`CATALOG_GAME_ORDER`) і константи
| `gameId` | UI | Гравці | `gameConfig` / режими |
| --- | --- | --- | --- |
| `checkers` | Шашки | 2 | `{ giveaway: boolean }` (Класичні / Піддавки) |
| `chess` | Шахи | 2 | `{ variant: 'classic' \| 'owl' }` (Класичні 8×8 FIDE / Совині шахи 16×16) |
| `battleship` | Морський бій | 2 | `{}` (10×10, 10 кораблів, без дотику по діагоналі) |
| `backgammon` | Нарди | 2 | `{ variant: 'short' \| 'long' }` (Короткі / Довгі) |
| `reversi` | Реверсі | 2 | `{ anti: boolean }` (Класичне Отелло / Антиреверсі 8×8) |
| `corners` | Куточки | 2 | `{ diagonal: boolean }` (Класичні / З діагоналями 8×8) |
| `tictactoe` | Хрестики-нулики | 2 | `{ variant: 'classic' \| 'gomoku' }` (Класичні 3×3 / 5 в ряд 15×15) |
| `domino` | Доміно | 2–4 | `{}` (28 кісточок 0–6, по 7, базар, «риба») |
| `memory` | Меморі із совами | 2–4 | `{ boardSize: '4x4' \| '4x5' \| '6x6', comboBonus }` (16/20/36 карток із совами) |
| `durak` | Дурень | 2–6 | `{ transferable, deckSize: 36\|52, teamMode, neighborsOnly, jokers, cheatMode }` (`jokers` лише при `52`) |
| `uno` | UNO | 2–8 | `{ stacking, sevenZero, drawUntilPlayable, jumpIn }` |
| `roulette` | Рулетка | 1–8 | `{ rounds }` (Європейська рулетка з віртуальними фішками, 2–50 раундів, підтримка соло) |
| `smishno` | Смішно-грішно | 3–10 (1–10 у Гаданні) | `{ mode: 'classic' \| 'fortune', endMode, targetScore, blackCardLimit }` |
| `investigation` | Кримінальне розслідування | 2–15 | `{ targetScore, caseTimerSec, deckMode, customCards }` (детективні загадки + власні `.txt`/JSON колоди) |
| `mathblitz` | Рахівниця | 1–8 | `{ mode: 'rounds' \| 'sprint' \| 'endless', difficulty, totalRounds, sprintDurationSec, topics }` (арифметика на швидкість, соло + турніри) |
| `yahtzee` | Гральні кістки | 1–6 | `{ gameMode: 'yahtzee' \| 'kreg', variant: 'classic' \| 'ordered', yahtzeeBonus }` (Яцзи: 5 кубиків, 13 комбінацій, +35/+100; Креґ: 3 кубики, 5 раундів; підтримка соло) |
| `tetris` | Тетріс | 1–6 | `{ mode: 'marathon' \| 'sprint' \| 'ultra', startLevel }` (Марафон / Спринт 40 ліній / Ультра 2 хв, спільна черга фігур, соло + мультиплеєр) |
| `cities` | Міста | 1–10 | `{ scope: 'world' \| 'ukraine', ... }` (географічна гра на останню літеру, соло + AI-боти) |
| `codenames` | Кодові імена | 4–12 | `{ pack: 'base' \| 'it' \| 'cinema', ... }` (командна гра 5×5, прихована ключ-карта для оперативників) |

Константи (`packages/shared/src/types.ts`, `bot-types.ts`): `TURN_TIMER_OPTIONS = [0, 30, 60, 90]`, `PARTICIPANT_ROLES = ['player', 'spectator']`, `ROOM_STATUSES = ['lobby', 'playing', 'finished']`, `BOT_DIFFICULTIES = ['easy', 'medium', 'hard']`, `BOT_SUPPORTED_GAME_IDS` (15 ігор, усі крім `smishno` та `investigation`), `REACTION_EMOJIS` (42 стікери / 5 паків у `public/stickers/{owls,beaver,horse,royal-owl,cat}/`).

## 3. Framework-first (`GamePlugin`)
Усі ігри реалізуються виключно через `GamePlugin<TConfig, TState, TMove, TView>` у `packages/shared`. Клієнт отримує тільки персоналізований `TView` (приховані дані суперника ніколи не передаються). Для підтримки AI-ботів плагін реалізує `supportsBots`, `getBotActionablePlayerIds`, `chooseBotMove` (опційно `observeStateForBot`, `evaluateDrawOfferForBot`); для входу посеред партії — `handlePlayerAdded`.
- **Додати/змінити гру:** `GAME_IDS` (`types.ts`) → `src/games/<id>/` (`types`, чисті правила, `bot.ts` для `applyTimeoutOrSkip`, `view.ts`, `index.ts`, Vitest-тести) → `GAME_REGISTRY` (`games/index.ts`) + експорт у `src/index.ts` → **збірка `@boardgame/shared`** → `apps/web`: `gameCatalog.ts` (`CATALOG_GAME_ORDER`, `GAME_ICON_SRC`, `CATALOG_GAMES`, `getRoomModeBadgesUk`), `gameRules.ts`, опції в `CreateRoomModal.tsx` і `LobbySettingsPanel.tsx`, UI в `components/games/<id>/` + `loadTable` (`next/dynamic(..., { ssr: false })`) у `GameTableSlot.tsx`, іконка `public/games/<id>.webp`.

## 4. Socket.IO протокол і інваріанти
Усі вхідні події валідуються Zod (`CLIENT_EVENT_SCHEMAS` у `packages/shared/src/protocol.ts`):
- **Client→Server (кімнати, 25):** `room:create`, `room:join`, `room:leave`, `room:reaction`, `room:updateNickname`, `room:selectTeam`, `room:toggleNextGameQueue`, `room:joinGame`, `game:start`, `game:restart`, `game:rematch`, `game:respondRematch`, `game:move`, `game:resign`, `game:offerDraw`, `game:respondDraw`, `host:togglePause`, `host:forceSkip`, `host:setRole`, `host:transferHost`, `host:kickParticipant`, `host:updateSettings`, `host:draftNextPlayers`, `host:addBot`, `host:updateBot`.
- **Client→Server (турніри, 17):** `tournament:create`, `tournament:join`, `tournament:leave`, `tournament:start`, `tournament:startNextStage`, `tournament:restart`, `tournament:updateSettings`, `tournament:setRole`, `tournament:kickParticipant`, `tournament:updateNickname`, `tournament:watchMatch`, `tournament:move`, `tournament:resign`, `tournament:offerDraw`, `tournament:respondDraw`, `tournament:hostForfeitMatch`, `tournament:reaction`.
- **Server→Client:** `room:state`, `room:reaction`, `room:notice`, `room:error`, `room:kicked`; для турнірів — `tournament:state`, `tournament:reaction`, `tournament:notice`, `tournament:error`, `tournament:kicked`.
- **Нова подія:** `protocol.ts` → `shared build` → `RoomMatch`/`RoomSession` (або `TournamentSession`) → `RoomManager`/`TournamentManager` → `socket-handlers.ts`/`tournament-socket-handlers.ts` → `useRoomActions.ts`/`useTournamentSocket.ts`.
- **Сервер:** кімнати й турніри живуть у RAM; `game:restart` повертає в `'lobby'` зі збереженням рахунку серії (`wins`), а `game:rematch` одразу стартує нову партію зі зсувом черговості місць (`rotateSeats`); зміна гри в лобі скидає `wins`; AI-боти виконують ходи через `BotOrchestrator` (`bot-orchestrator.ts`) із рівнями `easy`/`medium`/`hard`; для ігор із `handlePlayerAdded` підтримується приєднання посеред партії (`room:joinGame`, `allowMidGameJoin`); публічні лобі доступні через `GET /rooms/public`, статус кімнати — `GET /rooms/:code/status`, статус турніру — `GET /tournaments/:code/status`; таймери (`handleTimerExpired` у `room-match.ts`) завжди у `try/catch`; `DEFAULT_HOST_TRANSFER_DELAY_MS = 90_000`, `DEFAULT_REACTION_COOLDOWN_MS = 2_000`, `DEFAULT_EMPTY_ROOM_TTL_MS`.
- **Адмін-панель (`/admin`, `admin-routes.ts`):** доступ за Supabase Bearer-токеном лише для `ADMIN_USER_IDS`; керування кімнатами й турнірами (перегляд, кік, передача хоста, примусове закриття), broadcast-оголошення, режим обслуговування (`maintenanceMode`), вимкнення окремих ігор (`disabledGames`), пошук користувачів, історія матчів, погодинна статистика (`AdminStatsCollector` + `server_hourly_stats`) і трафік PostHog (`posthog-service.ts`).
- **Турніри (Single Elimination):** підтримка 2–32 учасників (`TOURNAMENT_GAME_IDS`), Bo1/Bo3/Bo5, автоматичні BYE, паралельні матчі раунду, запуск наступного етапу (`tournament:startNextStage`), стікери-реакції (`tournament:reaction`), техпоразка за тривалим дисконектом, перегляд столів спостерігачами та швидке перемикання між активними столами (`SpectatorMatchSwitcher`).
- **Supabase & Профілі:** опційна авторизація через Discord OAuth (`AuthProvider`, `supabase-service.ts`). Сервер через `service_role` викликає RPC `record_player_match_result` (оновлює `player_game_stats` із `current_streak`/`best_streak` + додає запис у `player_match_history`, із fallback на `increment_player_game_stat`) та `record_tournament_trophy` (додає кубок у `player_tournament_trophies`).
- **Клієнт:** `localStorage` ключі `boardgame_session_token`, `boardgame_nickname`, `boardgame_last_room`, `boardgame_muted`, `boardgame_image_quality`; `CreatedRoomHandoff` (15 с для того ж `socket.id`); `SILENT_REFRESH_MS = 50 * 60 * 1000`, `ACK_TIMEOUT_MS = 8_000`; `socketClient.ts` підтримує failover на резервний URL сервера; динамічні OG-метадані кімнат/турнірів (`roomMetadata.ts`) та експорт картки результату (`shareResult.ts`, `shareResultImage.ts`); використовувати `sound.ts` і `clipboard.ts`.

## 5. Дизайн, мобільний UI, ресурси та якість
- **Палітра й темна тема (`globals.css`, Tailwind CSS 4):** CSS-змінні для світлої та темної теми (`html.dark`): `canvas`, `surface`, `table`, `felt`, `borderWarm`, `textPrimary`, `textMuted`, `terracotta`, `olive`, `boardDark`, `boardLight`. Уникати жорстко заданих світлих класів (`bg-white` тощо) без `dark:`.
- **Шрифти й анімації:** `Literata` (`font-serif`/`font-display`), `Manrope` (`font-sans`, `cyrillic`); CSS keyframes `spotlight-in-next/prev`, `timer-shake`, `dice-tumble` з `prefers-reduced-motion: reduce`.
- **Мобільна ергономіка:** `ReactionBar` (`fixed bottom-2.5 left-2.5`) — нижня панель кожної гри на `< sm` мусить мати відступ (`pl-12`/`pl-14`/`ml-12`/`pb-12`). Код кімнати в `RoomTopBar` — `hidden md:inline-flex` (завжди доступний у `HostDrawer`).
- **Графіка й бандл:** іконки ігор — `WebP` (`public/games/`); піксель-арт (`public/owls/`, `public/stickers/`, `pixel-table-emblem.png`, `icon.png`) — `PNG-8`; усі растрові зображення виводити через `AdaptiveImage` (`next/image` у `WebP` з вибором якості в `ImageQualityControl`, без `[image-rendering:pixelated]` при даунскейлі) з явними `width`/`height`/`sizes`; у `next.config.mjs` стоїть `minimumCacheTTL: 2678400` (31 день), тому при заміні будь-якого зображення в `public/` під тією самою назвою обов'язково оновлювати версію в URL (`?v=2`, `?v=3` тощо, напр. у `GAME_ICON_SRC` в `gameCatalog.ts`), щоб скинути кеш `next/image`, CDN і браузерів; важкі модалки/столи — `next/dynamic(..., { ssr: false })`; **без `motion` на `/`**.
- **Код:** функції до 50 рядків, суворий TS без `any`, без `TODO`-заглушок, точкові diff, юніт-тести Vitest при зміні логіки.

## 6. Локальні `.env` і команди (PowerShell 5.1)
- **`.env`:** server — `PORT` (`8080`), `HOST` (`0.0.0.0`), `CORS_ORIGIN` (`true` або список через кому), опційно `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, `ADMIN_USER_IDS`, `POSTHOG_PERSONAL_API_KEY`, `POSTHOG_PROJECT_ID`, `POSTHOG_HOST`; web — опційно `NEXT_PUBLIC_SERVER_URL`, `NEXT_PUBLIC_FALLBACK_SERVER_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- У PowerShell 5.1 використовувати `;` замість `&&`:
```powershell
$env:COREPACK_ENABLE_DOWNLOAD_PROMPT='0'
corepack pnpm --filter @boardgame/shared build      # обов'язково після правок у shared
corepack pnpm --filter @boardgame/shared test
corepack pnpm --filter @boardgame/server test
corepack pnpm --filter @boardgame/web test
corepack pnpm --filter @boardgame/server typecheck
corepack pnpm --filter @boardgame/web typecheck
corepack pnpm test:e2e                              # Playwright E2E (піднімає server + web)
corepack pnpm dev:server                            # http://localhost:8080 (/health)
corepack pnpm dev:web                               # http://localhost:3000
```
- **Застереження:** 1) Не запускати `@boardgame/web build` паралельно з `next dev` (ламає `.next/`). 2) Після правок у `packages/shared` виконати `shared build` і перезапустити `dev:server`.
