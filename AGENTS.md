# AGENTS.md — PIXEL TABLE SPACE

Мультиплеєрний вебпортал настільних/карткових ігор (14 ігор, кімнати без реєстрації, AI-боти, опційна авторизація через Discord/Supabase, турніри 1 на 1 та адмін-панель). Увесь UI, правила й помилки — **українською (`uk`, поля `*Uk`, `<html lang="uk">`)**.

## 1. Монорепозиторій (`pnpm` workspaces)
- `packages/shared` (`@boardgame/shared`, `tsup` + Vitest + Zod): `src/types.ts` (`GAME_IDS`, `GamePlugin`, `RoomStateView`, `DrawOfferView`, `GameResult`), `src/bot-types.ts` (`BOT_DIFFICULTIES`, `BOT_SUPPORTED_GAME_IDS`, `BotDecisionContext`, `BotMatchMemory`), `src/protocol.ts` (`CLIENT_EVENT_SCHEMAS`), `src/games/index.ts` (`GAME_REGISTRY`), `src/games/<id>/` (`types`, логіка, `bot.ts`, `view.ts`, `index.ts`, `*.test.ts`), `src/tournament/` (`types.ts`, `protocol.ts`, `bracket.ts`, `bracket.test.ts`).
- `apps/server` (`@boardgame/server`, Fastify 5 + Socket.IO 4, RAM-кімнати й турніри, Vitest): `src/index.ts` (CLI `:8080`), `server.ts` (`/health`, `/rooms/public`, `/rooms/:code/status`, `/tournaments/:code/status`, `/admin/*`, CORS), `socket-handlers.ts`, `tournament-socket-handlers.ts`, `room-manager.ts`, `room-session.ts`, `room-match.ts`, `room-participants.ts`, `room-types.ts`, `bot-orchestrator.ts`, `tournament-manager.ts`, `tournament-session.ts`, `tournament-match.ts`, `tournament-participants.ts`, `tournament-session-view.ts`, `admin-routes.ts`, `admin-activity-log.ts`, `admin-stats-collector.ts`, `admin-types.ts`, `posthog-service.ts`, `supabase-service.ts`, `turn-timer.ts`, `reaction-plugin.ts`, `smishno-deck.ts`, `investigation-deck.ts`, `__tests__/`.
- `apps/web` (`@boardgame/web`, Next.js 14.2 App Router, React 18.3, Tailwind 3.4): `src/app/` (`layout.tsx`, `globals.css`, `page.tsx`, `room/[code]/page.tsx`, `tournament/[code]/page.tsx`, `admin/page.tsx`, `auth/callback/page.tsx`, `api/active-server/route.ts`), `src/components/` (`admin/` — панель моніторингу й керування; `auth/` — `AuthProvider`, `AuthHeaderButton`, `ProfileModal`, `ProfileActivityTabs`, `ProfileNicknameField`; `portal/` — `ActiveRoomBanner`, `PublicRoomsSection`, `CreateRoomModal`, `CreateTournamentModal`; `room/` — `AddBotBar`, `LobbyNicknameEditor`, `LobbySpectatorsSection`, `GameResultModal`; `tournament/` — `TournamentTopBar`, `TournamentLobbyView`, `TournamentBracketView`, `TournamentMatchView`, `SpectatorMatchSwitcher`; `shared/` — `GameRulesModal`, `ImageQualityControl`, `AppearancePopover`; `ui/` — `AdaptiveImage`, `AvatarBadge`; `games/GameTableSlot.tsx` + `<id>/`), `src/hooks/` (`useRoomSocket`, `useRoomActions`, `useRoomFeedback`, `useRoomIdleDisconnect`, `useTournamentSocket`, `useTurnCountdown`, `useSoundSettings`, `useImageQuality`, `usePortalAvailability`, `useTheme`), `src/lib/` (`gameCatalog.ts`, `gameRules.ts`, `socketClient.ts`, `tournamentClient.ts`, `adminClient.ts`, `supabaseClient.ts`, `serverUrl.ts`, `roomMetadata.ts`, `shareResult.ts`, `shareResultImage.ts`, `session.ts`, `sound.ts`, `imageQuality.ts`, `clipboard.ts`).
- `supabase/migrations/`: SQL-міграції профілів, статистики з серіями перемог, історії матчів, турнірних кубків та погодинної статистики сервера (`202612130001_profiles_and_stats.sql`, `202612150001_match_history_streaks_trophies.sql`, `202612210001_server_hourly_stats.sql`).
- `e2e/` + `playwright.config.ts`: E2E-сценарії Playwright (`room-lifecycle.spec.ts`, `tournament-lifecycle.spec.ts`).

## 2. Ігри (`CATALOG_GAME_ORDER`) і константи
| `gameId` | UI | Гравці | `gameConfig` / режими |
| --- | --- | --- | --- |
| `checkers` | Шашки | 2 | `{ giveaway: boolean }` (Класичні / Піддавки) |
| `chess` | Шахи | 2 | `{ variant: 'classic' \| 'owl' }` (Класичні 8×8 FIDE / Совині шахи 16×16) |
| `battleship` | Морський бій | 2 | `{}` (10×10, 10 кораблів, без дотику по діагоналі) |
| `backgammon` | Нарди | 2 | `{ variant: 'short' \| 'long' }` (Короткі / Довгі) |
| `domino` | Доміно | 2–4 | `{}` (28 кісточок 0–6, по 7, базар, «риба») |
| `memory` | Меморі | 2–4 | `{ boardSize: '4x4' \| '4x5' \| '6x6', comboBonus }` (16/20/36 карток із совами) |
| `durak` | Дурень | 2–6 | `{ transferable, deckSize: 36\|52, teamMode, neighborsOnly, jokers }` (`jokers` лише при `52`) |
| `uno` | UNO | 2–8 | `{ stacking, sevenZero, drawUntilPlayable, jumpIn }` |
| `roulette` | Рулетка | 1–8 | `{}` (Європейська рулетка з віртуальними фішками, підтримка соло) |
| `smishno` | Смішно-грішно | 3–10 (1–10 у Гаданні) | `{ mode: 'classic' \| 'fortune', endMode, targetScore, blackCardLimit }` |
| `investigation` | Кримінальне розслідування | 2–15 | `{ targetScore, caseTimerSec, deckMode, customCards }` (детективні загадки + власні `.txt`/JSON колоди) |
| `tictactoe` | Хрестики-нулики | 2 | `{ variant: 'classic' \| 'gomoku' }` (Класичні 3×3 / 5 в ряд 15×15) |
| `mathblitz` | Рахівниця | 1–8 | `{ mode: 'rounds' \| 'sprint' \| 'endless', difficulty, totalRounds, sprintDurationSec, topics }` (арифметика на швидкість, соло + турніри) |
| `yahtzee` | Яцзи | 1–6 | `{ variant: 'classic' \| 'ordered', yahtzeeBonus }` (5 кубиків, 13 комбінацій, бонус +35/+100, підтримка соло) |

Константи (`packages/shared/src/types.ts`, `bot-types.ts`): `TURN_TIMER_OPTIONS = [0, 30, 60, 90]`, `PARTICIPANT_ROLES = ['player', 'spectator']`, `ROOM_STATUSES = ['lobby', 'playing', 'finished']`, `BOT_DIFFICULTIES = ['easy', 'medium', 'hard']`, `BOT_SUPPORTED_GAME_IDS` (12 ігор, усі крім `smishno` та `investigation`), `REACTION_EMOJIS` (36 стікерів / 4 паки у `public/stickers/{owls,beaver,horse,royal-owl}/`).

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
- **Палітра й темна тема (`tailwind.config.ts` / `globals.css`):** CSS-змінні для світлої та темної теми (`html.dark`): `canvas`, `surface`, `table`, `felt`, `borderWarm`, `textPrimary`, `textMuted`, `terracotta`, `olive`, `boardDark`, `boardLight`. Уникати жорстко заданих світлих класів (`bg-white` тощо) без `dark:`.
- **Шрифти й анімації:** `Literata` (`font-serif`/`font-display`), `Manrope` (`font-sans`, `cyrillic`); CSS keyframes `spotlight-in-next/prev`, `timer-shake`, `dice-tumble` з `prefers-reduced-motion: reduce`.
- **Мобільна ергономіка:** `ReactionBar` (`fixed bottom-2.5 left-2.5`) — нижня панель кожної гри на `< sm` мусить мати відступ (`pl-12`/`pl-14`/`ml-12`/`pb-12`). Код кімнати в `RoomTopBar` — `hidden md:inline-flex` (завжди доступний у `HostDrawer`).
- **Графіка й бандл:** іконки ігор — `WebP` (`public/games/`); піксель-арт (`public/owls/`, `public/stickers/`, `pixel-table-emblem.png`, `icon.png`) — `PNG-8`; усі растрові зображення виводити через `AdaptiveImage` (`next/image` у `WebP` з вибором якості в `ImageQualityControl`, без `[image-rendering:pixelated]` при даунскейлі) з явними `width`/`height`/`sizes`; у `next.config.mjs` стоїть `minimumCacheTTL: 2678400` (31 день), тому при заміні будь-якого зображення в `public/` під тією самою назвою обов'язково оновлювати версію в URL (`?v=2`, `?v=3` тощо, напр. у `GAME_ICON_SRC` в `gameCatalog.ts`), щоб скинути кеш `next/image`, CDN і браузерів; важкі модалки/столи — `next/dynamic(..., { ssr: false })`; **без `framer-motion` на `/`**.
- **Код:** функції до 50 рядків, суворий TS без `any`, без `TODO`-заглушок, точкові diff, юніт-тести Vitest при зміні логіки.

## 6. Локальні `.env` і команди (PowerShell 5.1)
- **`.env`:** server — `PORT` (`8080`), `HOST` (`0.0.0.0`), `CORS_ORIGIN` (`true` або список через кому), опційно `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, `ADMIN_USER_IDS`, `POSTHOG_PERSONAL_API_KEY`, `POSTHOG_PROJECT_ID`, `POSTHOG_HOST`; web — опційно `NEXT_PUBLIC_SERVER_URL`, `NEXT_PUBLIC_FALLBACK_SERVER_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- У PowerShell 5.1 використовувати `;` замість `&&`:
```powershell
$env:COREPACK_ENABLE_DOWNLOAD_PROMPT='0'
corepack pnpm --filter @boardgame/shared build      # обов'язково після правок у shared
corepack pnpm --filter @boardgame/shared test
corepack pnpm --filter @boardgame/server test
corepack pnpm --filter @boardgame/server typecheck
corepack pnpm --filter @boardgame/web typecheck
corepack pnpm test:e2e                              # Playwright E2E (піднімає server + web)
corepack pnpm dev:server                            # http://localhost:8080 (/health)
corepack pnpm dev:web                               # http://localhost:3000
```
- **Застереження:** 1) Не запускати `@boardgame/web build` паралельно з `next dev` (ламає `.next/`). 2) Після правок у `packages/shared` виконати `shared build` і перезапустити `dev:server`.
