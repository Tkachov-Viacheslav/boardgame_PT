import compress from '@fastify/compress';
import cors from '@fastify/cors';
import Fastify, { type FastifyInstance } from 'fastify';
import { Server as SocketIOServer } from 'socket.io';
import {
  GAME_IDS,
  RoomCodeSchema,
  TournamentCodeSchema,
  listGameMetas,
  setCitiesDictionaryProvider,
  setCitiesMissingReporter,
  setInvestigationDeckProvider,
  setSmishnoDeckProvider,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from '@boardgame/shared';
import { AdminActivityLog } from './admin-activity-log';
import { AdminErrorLog } from './admin-error-log';
import { parseAdminUserIds, registerAdminRoutes } from './admin-routes';
import { AdminStatsCollector } from './admin-stats-collector';
import {
  MissingCitiesStore,
  loadCitiesDictionaryFromDisk,
} from './cities-dictionary';
import { FeatureFlagStore } from './feature-flag-store';
import { registerHttpRateLimit } from './http-rate-limit';
import { loadInvestigationDeckFromDisk } from './investigation-deck';
import { PresenceManager } from './presence-manager';
import { RoomManager, type RoomManagerOptions } from './room-manager';
import { loadSmishnoDeckFromDisk } from './smishno-deck';
import { registerSocketHandlers } from './socket-handlers';
import { createSupabaseBackendService } from './supabase-service';
import { TournamentManager } from './tournament-manager';

export interface ServerOptions extends RoomManagerOptions {
  corsOrigin?: string | boolean;
  tournamentDisconnectForfeitMs?: number;
  tournamentNextGameDelayMs?: number;
  adminUserIds?: string | readonly string[];
}

export interface ServerBundle {
  fastify: FastifyInstance;
  io: SocketIOServer<ClientToServerEvents, ServerToClientEvents>;
  roomManager: RoomManager;
  tournamentManager: TournamentManager;
}

const FEATURE_TOKEN_CACHE_TTL_MS = 60_000;
const FEATURE_TOKEN_CACHE_MAX_ENTRIES = 1_000;
const JWT_SHAPE_RE = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

export function parseCorsOrigin(rawOrigin?: string | boolean): boolean | string | string[] {
  if (typeof rawOrigin === 'boolean') {
    return rawOrigin;
  }
  const isProd = process.env.NODE_ENV === 'production';
  if (!rawOrigin) {
    if (isProd) {
      console.warn('[security] CORS_ORIGIN is not set in production; disabling wildcard CORS');
      return false;
    }
    return true;
  }

  const trimmed = rawOrigin.trim();
  const normalized = trimmed.toLowerCase();
  if (trimmed.length === 0 || trimmed === '*' || normalized === 'true') {
    if (isProd) {
      console.warn('[security] Wildcard CORS_ORIGIN is disabled in production');
      return false;
    }
    return true;
  }
  if (normalized === 'false') {
    return false;
  }

  const origins = trimmed
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);

  if (origins.length === 0) {
    return !isProd;
  }
  return origins.length === 1 ? (origins[0] ?? !isProd) : origins;
}

function normalizeServerOptions(input?: ServerOptions | string | boolean): ServerOptions {
  if (typeof input === 'string' || typeof input === 'boolean') {
    return { corsOrigin: input };
  }
  return input ?? {};
}

export async function createServer(
  optionsInput?: ServerOptions | string | boolean,
): Promise<ServerBundle> {
  const options = normalizeServerOptions(optionsInput);
  const corsOrigin = parseCorsOrigin(options.corsOrigin ?? process.env.CORS_ORIGIN);

  const missingCitiesStore = new MissingCitiesStore();
  setSmishnoDeckProvider(() => loadSmishnoDeckFromDisk());
  setInvestigationDeckProvider(() => loadInvestigationDeckFromDisk());
  setCitiesDictionaryProvider(() => loadCitiesDictionaryFromDisk());
  setCitiesMissingReporter((report) => missingCitiesStore.record(report));

  const fastify = Fastify({ logger: false });
  await fastify.register(cors, { origin: corsOrigin });
  await fastify.register(compress, { threshold: 1024 });
  registerHttpRateLimit(fastify);

  const supabaseService = options.supabaseService ?? createSupabaseBackendService();
  const activityLog = new AdminActivityLog();
  const errorLog = new AdminErrorLog();
  const featureFlagStore = new FeatureFlagStore();
  const adminIds = parseAdminUserIds(options.adminUserIds ?? process.env.ADMIN_USER_IDS);

  fastify.setErrorHandler((err, request, reply) => {
    const statusCode =
      typeof (err as { statusCode?: unknown }).statusCode === 'number'
        ? (err as { statusCode: number }).statusCode
        : 500;
    if (statusCode >= 500) {
      errorLog.record('http', err, `${request.method} ${request.url}`);
    }
    const message = err instanceof Error ? err.message : 'Внутрішня помилка сервера';
    return reply.code(statusCode).send({
      error: statusCode >= 500 ? 'Internal Server Error' : 'Bad Request',
      errorUk: statusCode >= 500 ? 'Внутрішня помилка сервера' : message,
    });
  });

  let statsCollectorRef: AdminStatsCollector | null = null;

  const roomManager = new RoomManager({
    emptyRoomTtlMs: options.emptyRoomTtlMs,
    hostTransferDelayMs: options.hostTransferDelayMs,
    reactionCooldownMs: options.reactionCooldownMs,
    maxRooms: options.maxRooms,
    supabaseService,
    activityLog,
    onRoomCreated: () => statsCollectorRef?.recordRoomCreated(),
  });

  const tournamentManager = new TournamentManager({
    emptyTtlMs: options.emptyRoomTtlMs,
    hostTransferDelayMs: options.hostTransferDelayMs,
    disconnectForfeitMs: options.tournamentDisconnectForfeitMs,
    nextGameDelayMs: options.tournamentNextGameDelayMs,
    supabaseService,
    activityLog,
    onTournamentCreated: () => statsCollectorRef?.recordTournamentCreated(),
  });

  if (supabaseService.getRuntimeSetting) {
    const [savedDisabledGames, savedFeatureFlags, savedMissingCities, savedCustomCities] =
      await Promise.all([
        supabaseService.getRuntimeSetting<unknown>('disabled_games'),
        supabaseService.getRuntimeSetting<unknown>('feature_flags'),
        supabaseService.getRuntimeSetting<unknown>('cities_missing'),
        supabaseService.getRuntimeSetting<unknown>('cities_custom'),
      ]);
    if (Array.isArray(savedDisabledGames)) {
      for (const entry of savedDisabledGames) {
        if (typeof entry === 'string' && GAME_IDS.includes(entry as (typeof GAME_IDS)[number])) {
          const gameId = entry as (typeof GAME_IDS)[number];
          roomManager.setGameDisabled(gameId, true);
          tournamentManager.setGameDisabled(gameId, true);
        }
      }
    }
    if (savedFeatureFlags) {
      featureFlagStore.hydrate(savedFeatureFlags);
    }
    missingCitiesStore.hydrateFromRemote(savedMissingCities, savedCustomCities);
  }

  if (supabaseService.setRuntimeSetting) {
    const setRuntimeSetting = supabaseService.setRuntimeSetting;
    missingCitiesStore.setRemotePersistence({
      saveMissing: (items) => setRuntimeSetting('cities_missing', items),
      saveCustom: (entries) => setRuntimeSetting('cities_custom', entries),
    });
  }

  const featureTokenCache = new Map<string, { isAdmin: boolean; expiresAtMs: number }>();

  fastify.get('/features', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    let isAdmin = false;
    const authHeader = request.headers.authorization;
    const match = typeof authHeader === 'string' ? /^Bearer\s+(.+)$/i.exec(authHeader.trim()) : null;
    const token = match?.[1]?.trim();
    if (
      token &&
      JWT_SHAPE_RE.test(token) &&
      adminIds.size > 0 &&
      supabaseService.isEnabled()
    ) {
      const now = Date.now();
      const cached = featureTokenCache.get(token);
      if (cached && cached.expiresAtMs > now) {
        isAdmin = cached.isAdmin;
      } else {
        const verified = await supabaseService.verifyAuthToken(token);
        isAdmin = Boolean(verified && adminIds.has(verified.userId));
        if (featureTokenCache.size >= FEATURE_TOKEN_CACHE_MAX_ENTRIES) {
          for (const [key, entry] of featureTokenCache.entries()) {
            if (entry.expiresAtMs <= now) featureTokenCache.delete(key);
          }
        }
        if (featureTokenCache.size < FEATURE_TOKEN_CACHE_MAX_ENTRIES) {
          featureTokenCache.set(token, { isAdmin, expiresAtMs: now + FEATURE_TOKEN_CACHE_TTL_MS });
        }
      }
    }
    return {
      isAdmin,
      flags: featureFlagStore.resolveForUser(isAdmin),
    };
  });

  fastify.get('/health', async (_request, reply) => {
    reply.header('Cache-Control', 'public, max-age=3, stale-while-revalidate=5');
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  });

  fastify.get('/rooms/public', async (_request, reply) => {
    reply.header('Cache-Control', 'public, max-age=3, stale-while-revalidate=5');
    return {
      rooms: roomManager.listPublicRooms(),
      maintenanceMode: roomManager.isMaintenanceMode(),
      disabledGames: roomManager.getDisabledGames(),
    };
  });

  fastify.get<{ Params: { code: string } }>('/rooms/:code/status', async (request, reply) => {
    const parsed = RoomCodeSchema.safeParse(request.params.code);
    if (!parsed.success) {
      return reply.code(400).send({
        exists: false,
        errorUk: parsed.error.issues[0]?.message ?? 'Некоректний код кімнати',
      });
    }
    return roomManager.getRoomStatus(parsed.data);
  });

  fastify.get<{ Params: { code: string } }>('/tournaments/:code/status', async (request, reply) => {
    const parsed = TournamentCodeSchema.safeParse(request.params.code);
    if (!parsed.success) {
      return reply.code(400).send({
        exists: false,
        errorUk: parsed.error.issues[0]?.message ?? 'Некоректний код турніру',
      });
    }
    return tournamentManager.getTournamentStatus(parsed.data);
  });

  const io = new SocketIOServer<ClientToServerEvents, ServerToClientEvents>(fastify.server, {
    cors: { origin: corsOrigin },
    maxHttpBufferSize: 256 * 1024,
  });

  io.engine.on('connection_error', (err: { message?: string; code?: number; context?: unknown }) => {
    errorLog.record(
      'socket',
      err?.message ?? 'Socket.IO connection error',
      typeof err?.code === 'number' ? `code=${err.code}` : undefined,
    );
  });

  const presenceManager = new PresenceManager({
    getUserRoomInfo: (userId) => roomManager.getUserActiveRoomInfo(userId),
    getRoomInfoByCode: (roomCode) => {
      const room = roomManager.getRoom(roomCode);
      if (!room) return null;
      return { code: room.code, gameId: room.getAdminSummary().gameId };
    },
  });

  registerSocketHandlers(
    io,
    roomManager,
    supabaseService,
    tournamentManager,
    presenceManager,
  );

  const statsCollector = new AdminStatsCollector({
    getConnectedSockets: () => io.engine.clientsCount,
    getActiveRooms: () => roomManager.getActiveRoomCount(),
    supabaseService,
  });
  statsCollectorRef = statsCollector;

  registerAdminRoutes({
    fastify,
    io,
    roomManager,
    tournamentManager,
    supabaseService,
    activityLog,
    errorLog,
    statsCollector,
    featureFlagStore,
    missingCitiesStore,
    adminUserIds: options.adminUserIds,
  });

  fastify.addHook('preClose', async () => {
    statsCollector.dispose();
    io.disconnectSockets(true);
    roomManager.dispose();
    tournamentManager.dispose();
  });

  fastify.addHook('onClose', async () => {
    await io.close();
  });

  return { fastify, io, roomManager, tournamentManager };
}
