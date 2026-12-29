import { createHash } from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Server as SocketIOServer } from 'socket.io';
import { z } from 'zod';
import {
  FEATURE_FLAG_CATALOG,
  FEATURE_FLAG_IDS,
  FeatureFlagModeSchema,
  GAME_IDS,
  RoomCodeSchema,
  TournamentCodeSchema,
  type FeatureFlagId,
  type FeatureFlagMode,
  type GameId,
  type NoticeSeverity,
} from '@boardgame/shared';
import type { AdminActivityLog } from './admin-activity-log';
import { AdminErrorLog } from './admin-error-log';
import type { AdminStatsCollector } from './admin-stats-collector';
import type { AdminOverviewResponse } from './admin-types';
import type { MissingCitiesStore } from './cities-dictionary';
import { lookupCityInWikidata } from './cities-lookup';
import { FeatureFlagStore } from './feature-flag-store';
import {
  fetchPostHogTrafficStats,
  updatePostHogIssueStatus,
  type PostHogErrorFilter,
} from './posthog-service';
import type { RoomManager } from './room-manager';
import type { SupabaseBackendService } from './supabase-service';
import type { TournamentManager } from './tournament-manager';

const TOKEN_CACHE_TTL_MS = 2 * 60 * 1000;
const TOKEN_CACHE_MAX_ENTRIES = 200;

const BroadcastSchema = z.object({
  messageUk: z.string().trim().min(1, 'Введіть текст оголошення').max(300, 'Максимум 300 символів'),
  severity: z.enum(['info', 'warning']).optional().default('warning'),
});

const MaintenanceSchema = z.object({
  enabled: z.boolean(),
});

const ParticipantActionSchema = z.object({
  playerId: z.string().trim().min(1, 'Не вказано учасника'),
});

const GameToggleSchema = z.object({
  enabled: z.boolean(),
});

const FeatureFlagUpdateSchema = z.object({
  mode: FeatureFlagModeSchema,
});

const FEATURE_MODE_LABELS_UK: Record<FeatureFlagMode, string> = {
  off: 'Вимкнено',
  admin: 'Тільки адміни',
  all: 'Для всіх',
};

const PostHogIssueStatusSchema = z.object({
  status: z.enum(['active', 'resolved', 'suppressed']),
});

const ApproveCitySchema = z.object({
  nameUk: z.string().trim().min(2, 'Введіть назву міста').max(80),
  countryCode: z.string().trim().min(2).max(2).optional().default('UA'),
  population: z.number().int().min(0).max(50_000_000).optional().default(5000),
  aliases: z.array(z.string().trim().min(1).max(80)).max(10).optional(),
});

const DismissMissingCitySchema = z.object({
  normalized: z.string().trim().min(1).max(80),
});

export interface AdminRoutesDeps {
  fastify: FastifyInstance;
  io: SocketIOServer;
  roomManager: RoomManager;
  tournamentManager: TournamentManager;
  supabaseService: SupabaseBackendService;
  activityLog: AdminActivityLog;
  errorLog?: AdminErrorLog;
  statsCollector: AdminStatsCollector;
  featureFlagStore?: FeatureFlagStore;
  missingCitiesStore?: MissingCitiesStore;
  adminUserIds?: string | readonly string[];
}

export function parseAdminUserIds(input?: string | readonly string[]): Set<string> {
  if (!input) {
    return new Set();
  }
  const list = typeof input === 'string' ? input.split(',') : input;
  const result = new Set<string>();
  for (const entry of list) {
    const trimmed = entry.trim();
    if (trimmed.length > 0) {
      result.add(trimmed);
    }
  }
  return result;
}

function extractBearerToken(header?: string): string | null {
  if (!header) {
    return null;
  }
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  const token = match?.[1]?.trim();
  return token && token.length > 0 ? token : null;
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function toMb(bytes: number): number {
  return Math.round((bytes / (1024 * 1024)) * 10) / 10;
}

export function registerAdminRoutes(deps: AdminRoutesDeps): void {
  const {
    fastify,
    io,
    roomManager,
    tournamentManager,
    supabaseService,
    activityLog,
    statsCollector,
  } = deps;
  const errorLog = deps.errorLog ?? new AdminErrorLog();
  const featureFlags = deps.featureFlagStore ?? new FeatureFlagStore();
  const adminIds = parseAdminUserIds(deps.adminUserIds ?? process.env.ADMIN_USER_IDS);
  const tokenCache = new Map<string, { userId: string; expiresAtMs: number }>();

  async function resolveAdminUserId(token: string): Promise<string | null> {
    const key = hashToken(token);
    const now = Date.now();
    const cached = tokenCache.get(key);
    if (cached && cached.expiresAtMs > now) {
      return cached.userId;
    }
    const verified = await supabaseService.verifyAuthToken(token);
    if (!verified) {
      tokenCache.delete(key);
      return null;
    }
    if (tokenCache.size >= TOKEN_CACHE_MAX_ENTRIES) {
      for (const [entryKey, entry] of tokenCache.entries()) {
        if (entry.expiresAtMs <= now) {
          tokenCache.delete(entryKey);
        }
      }
      if (tokenCache.size >= TOKEN_CACHE_MAX_ENTRIES) {
        const oldestKey = tokenCache.keys().next().value;
        if (oldestKey !== undefined) {
          tokenCache.delete(oldestKey);
        }
      }
    }
    tokenCache.set(key, { userId: verified.userId, expiresAtMs: now + TOKEN_CACHE_TTL_MS });
    return verified.userId;
  }

  async function requireAdmin(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    if (adminIds.size === 0) {
      return reply.code(403).send({
        ok: false,
        errorUk: 'Адмін-панель не налаштована (ADMIN_USER_IDS порожній)',
      });
    }
    const token = extractBearerToken(request.headers.authorization);
    if (!token) {
      return reply.code(401).send({ ok: false, errorUk: 'Потрібна авторизація' });
    }
    const userId = await resolveAdminUserId(token);
    if (!userId) {
      return reply.code(401).send({ ok: false, errorUk: 'Недійсний або прострочений токен' });
    }
    if (!adminIds.has(userId)) {
      return reply.code(403).send({ ok: false, errorUk: 'Недостатньо прав доступу' });
    }
    (request as FastifyRequest & { adminUserId?: string }).adminUserId = userId;
  }

  fastify.register(async (adminScope) => {
    adminScope.addHook('preHandler', requireAdmin);

    adminScope.get('/me', async (request) => ({
      ok: true,
      userId: (request as FastifyRequest & { adminUserId?: string }).adminUserId ?? null,
    }));

    adminScope.get('/overview', async (): Promise<AdminOverviewResponse> => {
      const rooms = roomManager.listAdminRooms();
      const tournaments = tournamentManager.listAdminTournaments();
      const mem = process.memoryUsage();
      let roomsLobby = 0;
      let roomsPlaying = 0;
      let roomsFinished = 0;
      let roomsPublic = 0;
      let roomsPrivate = 0;
      for (const room of rooms) {
        if (room.status === 'lobby') roomsLobby += 1;
        else if (room.status === 'playing') roomsPlaying += 1;
        else roomsFinished += 1;
        if (room.isPublic) roomsPublic += 1;
        else roomsPrivate += 1;
      }

      return {
        server: {
          revision: process.env.K_REVISION ?? 'local',
          uptimeSec: Math.floor(process.uptime()),
          memoryRssMb: toMb(mem.rss),
          memoryHeapUsedMb: toMb(mem.heapUsed),
          connectedSockets: io.engine.clientsCount,
          maintenanceMode: roomManager.isMaintenanceMode(),
          disabledGames: roomManager.getDisabledGames(),
          featureFlags: featureFlags.getModes(),
          timestamp: new Date().toISOString(),
        },
        counts: {
          roomsTotal: rooms.length,
          roomsLobby,
          roomsPlaying,
          roomsFinished,
          roomsPublic,
          roomsPrivate,
          tournamentsTotal: tournaments.length,
        },
        rooms,
        tournaments,
        recentEvents: activityLog.list(),
      };
    });

    adminScope.delete<{ Params: { code: string } }>('/rooms/:code', async (request, reply) => {
      const parsed = RoomCodeSchema.safeParse(request.params.code);
      if (!parsed.success) {
        return reply.code(400).send({ ok: false, errorUk: 'Некоректний код кімнати' });
      }
      const closed = roomManager.forceCloseRoom(parsed.data);
      if (!closed) {
        return reply.code(404).send({ ok: false, errorUk: 'Кімнату не знайдено' });
      }
      activityLog.record('admin', `Примусово закрито кімнату ${parsed.data}`);
      return { ok: true, code: parsed.data };
    });

    adminScope.post<{ Params: { code: string } }>(
      '/rooms/:code/kick',
      async (request, reply) => {
        const codeParsed = RoomCodeSchema.safeParse(request.params.code);
        const bodyParsed = ParticipantActionSchema.safeParse(request.body);
        if (!codeParsed.success || !bodyParsed.success) {
          return reply.code(400).send({ ok: false, errorUk: 'Некоректні параметри запиту' });
        }
        const res = roomManager.adminKickParticipant(codeParsed.data, bodyParsed.data.playerId);
        if (!res.ok) {
          return reply.code(400).send({ ok: false, errorUk: res.errorUk });
        }
        activityLog.record('admin', `Кікнуто учасника з кімнати ${codeParsed.data}`);
        return { ok: true };
      },
    );

    adminScope.post<{ Params: { code: string } }>(
      '/rooms/:code/transfer-host',
      async (request, reply) => {
        const codeParsed = RoomCodeSchema.safeParse(request.params.code);
        const bodyParsed = ParticipantActionSchema.safeParse(request.body);
        if (!codeParsed.success || !bodyParsed.success) {
          return reply.code(400).send({ ok: false, errorUk: 'Некоректні параметри запиту' });
        }
        const res = roomManager.adminTransferHost(codeParsed.data, bodyParsed.data.playerId);
        if (!res.ok) {
          return reply.code(400).send({ ok: false, errorUk: res.errorUk });
        }
        activityLog.record('admin', `Передано права хоста в кімнаті ${codeParsed.data}`);
        return { ok: true };
      },
    );

    adminScope.delete<{ Params: { code: string } }>(
      '/tournaments/:code',
      async (request, reply) => {
        const parsed = TournamentCodeSchema.safeParse(request.params.code);
        if (!parsed.success) {
          return reply.code(400).send({ ok: false, errorUk: 'Некоректний код турніру' });
        }
        const closed = tournamentManager.forceCloseTournament(parsed.data);
        if (!closed) {
          return reply.code(404).send({ ok: false, errorUk: 'Турнір не знайдено' });
        }
        activityLog.record('admin', `Примусово закрито турнір ${parsed.data}`);
        return { ok: true, code: parsed.data };
      },
    );

    adminScope.post('/broadcast', async (request, reply) => {
      const parsed = BroadcastSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          ok: false,
          errorUk: parsed.error.issues[0]?.message ?? 'Некоректне повідомлення',
        });
      }
      const severity: NoticeSeverity = parsed.data.severity;
      const roomsNotified = roomManager.broadcastAdminNotice(parsed.data.messageUk, severity);
      const tournamentsNotified = tournamentManager.broadcastAdminNotice(
        parsed.data.messageUk,
        severity,
      );
      activityLog.record('admin', `Надіслано оголошення: "${parsed.data.messageUk.slice(0, 60)}"`);
      return { ok: true, roomsNotified, tournamentsNotified };
    });

    adminScope.post('/maintenance', async (request, reply) => {
      const parsed = MaintenanceSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ ok: false, errorUk: 'Некоректне значення maintenance' });
      }
      roomManager.setMaintenanceMode(parsed.data.enabled);
      tournamentManager.setMaintenanceMode(parsed.data.enabled);
      activityLog.record(
        'admin',
        parsed.data.enabled ? 'Увімкнено режим обслуговування' : 'Вимкнено режим обслуговування',
      );
      return { ok: true, maintenanceMode: parsed.data.enabled };
    });

    adminScope.post<{ Params: { gameId: string } }>(
      '/games/:gameId/toggle',
      async (request, reply) => {
        const gameId = request.params.gameId as GameId;
        if (!GAME_IDS.includes(gameId)) {
          return reply.code(400).send({ ok: false, errorUk: 'Невідома гра' });
        }
        const parsed = GameToggleSchema.safeParse(request.body);
        if (!parsed.success) {
          return reply.code(400).send({ ok: false, errorUk: 'Некоректне значення enabled' });
        }
        const disabled = !parsed.data.enabled;
        roomManager.setGameDisabled(gameId, disabled);
        tournamentManager.setGameDisabled(gameId, disabled);
        const disabledGames = roomManager.getDisabledGames();
        await supabaseService.setRuntimeSetting?.('disabled_games', disabledGames);
        activityLog.record(
          'admin',
          disabled ? `Вимкнено гру ${gameId}` : `Увімкнено гру ${gameId}`,
        );
        return { ok: true, gameId, disabled, disabledGames };
      },
    );

    adminScope.post<{ Params: { flagId: string } }>(
      '/features/:flagId',
      async (request, reply) => {
        const flagId = request.params.flagId as FeatureFlagId;
        if (!FEATURE_FLAG_IDS.includes(flagId)) {
          return reply.code(400).send({ ok: false, errorUk: 'Невідома функція' });
        }
        const parsed = FeatureFlagUpdateSchema.safeParse(request.body);
        if (!parsed.success) {
          return reply.code(400).send({ ok: false, errorUk: 'Некоректний режим функції' });
        }
        const mode = parsed.data.mode;
        featureFlags.setMode(flagId, mode);
        const allModes = featureFlags.getModes();
        await supabaseService.setRuntimeSetting?.('feature_flags', allModes);
        const title = FEATURE_FLAG_CATALOG[flagId].titleUk;
        activityLog.record('admin', `Функція "${title}": ${FEATURE_MODE_LABELS_UK[mode]}`);
        return { ok: true, flagId, mode, featureFlags: allModes };
      },
    );

    adminScope.get<{ Querystring: { q?: string } }>('/users', async (request) => {
      const query = typeof request.query?.q === 'string' ? request.query.q : '';
      const rawUsers = supabaseService.searchAdminUsers
        ? await supabaseService.searchAdminUsers(query)
        : [];
      const users = rawUsers.map((user) => ({
        ...user,
        isAdmin: adminIds.has(user.id),
      }));
      return { ok: true, users };
    });

    adminScope.get<{ Params: { userId: string } }>('/users/:userId', async (request, reply) => {
      const userId = request.params.userId?.trim();
      if (!userId) {
        return reply.code(400).send({ ok: false, errorUk: 'Не вказано ID гравця' });
      }
      const details = supabaseService.getAdminUserDetails
        ? await supabaseService.getAdminUserDetails(userId)
        : null;
      if (!details) {
        return reply.code(404).send({ ok: false, errorUk: 'Статистику гравця не знайдено' });
      }
      return { ok: true, details };
    });

    adminScope.get<{ Querystring: { page?: string; pageSize?: string; gameId?: string } }>(
      '/history',
      async (request) => {
        const page = Number(request.query?.page ?? 1) || 1;
        const pageSize = Number(request.query?.pageSize ?? 50) || 50;
        const rawGame = request.query?.gameId?.trim();
        const gameId = rawGame && GAME_IDS.includes(rawGame as GameId) ? (rawGame as GameId) : undefined;
        const result = supabaseService.listAdminMatchHistory
          ? await supabaseService.listAdminMatchHistory({ page, pageSize, gameId })
          : { items: [], page, pageSize, total: 0, totalPages: 0 };
        return { ok: true, ...result };
      },
    );

    adminScope.get<{ Querystring: { range?: string } }>('/stats', async (request) => {
      const range = request.query?.range ?? '24h';
      const rangeHours =
        range === '24h' ? 24 : range === '7d' ? 24 * 7 : range === '30d' ? 24 * 30 : null;
      const stored = supabaseService.getHourlyServerStats
        ? await supabaseService.getHourlyServerStats(rangeHours)
        : [];
      const current = statsCollector.getCurrentSnapshot();
      const merged = [...stored];
      const currentBucketMs = Date.parse(current.hourBucket);
      const existingIdx = merged.findIndex(
        (p) => p.hourBucket === current.hourBucket || Date.parse(p.hourBucket) === currentBucketMs,
      );
      if (existingIdx >= 0) {
        const prev = merged[existingIdx]!;
        merged[existingIdx] = {
          hourBucket: prev.hourBucket,
          peakSockets: Math.max(prev.peakSockets, current.peakSockets),
          peakRooms: Math.max(prev.peakRooms, current.peakRooms),
          roomsCreated: prev.roomsCreated + current.roomsCreated,
          tournamentsCreated: prev.tournamentsCreated + current.tournamentsCreated,
        };
      } else {
        merged.push(current);
      }
      return { ok: true, range, points: merged };
    });

    adminScope.get<{ Querystring: { range?: string; errorStatus?: string } }>(
      '/traffic',
      async (request) => {
        const raw = request.query?.range;
        const range = raw === '24h' || raw === '7d' || raw === '30d' ? raw : '7d';
        const rawStatus = request.query?.errorStatus;
        const errorStatus: PostHogErrorFilter =
          rawStatus === 'resolved' || rawStatus === 'all' ? rawStatus : 'active';
        const traffic = await fetchPostHogTrafficStats(range, process.env, errorStatus);
        return { ok: true, ...traffic };
      },
    );

    adminScope.patch<{ Params: { issueId: string }; Body: unknown }>(
      '/errors/posthog/:issueId',
      async (request, reply) => {
        const issueId = request.params.issueId?.trim();
        if (!issueId) {
          return reply.code(400).send({ errorUk: 'Некоректний ідентифікатор помилки' });
        }
        const parsed = PostHogIssueStatusSchema.safeParse(request.body);
        if (!parsed.success) {
          return reply.code(400).send({ errorUk: 'Некоректний статус помилки' });
        }
        const result = await updatePostHogIssueStatus(issueId, parsed.data.status);
        if (!result.ok) {
          return reply.code(result.statusCode).send({ errorUk: result.errorUk });
        }
        activityLog.record('admin', `Оновлено статус помилки PostHog (${parsed.data.status})`);
        return { ok: true, issueId, status: result.status };
      },
    );

    adminScope.get('/errors/server', async () => ({
      ok: true,
      errors: errorLog.list(),
    }));

    adminScope.delete('/errors/server', async () => {
      errorLog.clear();
      activityLog.record('admin', 'Очищено лог серверних помилок');
      return { ok: true };
    });

    adminScope.get('/cities/missing', async () => ({
      ok: true,
      items: deps.missingCitiesStore ? deps.missingCitiesStore.list(300) : [],
    }));

    adminScope.get<{ Querystring: { q?: string } }>('/cities/lookup', async (request, reply) => {
      const q = (request.query.q ?? '').trim();
      if (q.length < 2 || q.length > 80) {
        return reply.code(400).send({ errorUk: 'Введіть назву міста (від 2 символів)' });
      }
      const result = await lookupCityInWikidata(q);
      return { ok: true, result };
    });

    adminScope.post<{ Body: unknown }>('/cities/approve', async (request, reply) => {
      if (!deps.missingCitiesStore) {
        return reply.code(503).send({ errorUk: 'Сховище міст недоступне' });
      }
      const parsed = ApproveCitySchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ errorUk: 'Некоректні дані міста' });
      }
      const added = deps.missingCitiesStore.approve(parsed.data);
      await deps.missingCitiesStore.syncRemote();
      activityLog.record('admin', `Додано місто «${added.nameUk}» (${added.countryCode}) до бази`);
      return { ok: true, city: added };
    });

    adminScope.delete<{ Body: unknown }>('/cities/missing', async (request, reply) => {
      if (!deps.missingCitiesStore) {
        return reply.code(503).send({ errorUk: 'Сховище міст недоступне' });
      }
      const parsed = DismissMissingCitySchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ errorUk: 'Не вказано назву для видалення' });
      }
      const removed = deps.missingCitiesStore.dismiss(parsed.data.normalized);
      if (removed) {
        await deps.missingCitiesStore.syncRemote();
      }
      return { ok: true, removed };
    });
  }, { prefix: '/admin' });
}
