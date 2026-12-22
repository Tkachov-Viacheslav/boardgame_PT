import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ParticipantSocket } from '../room-types';
import { createServer, type ServerBundle } from '../server';
import type { SupabaseBackendService } from '../supabase-service';

function createFakeSocket(id: string): ParticipantSocket & { emitted: Array<{ event: string; payload: unknown }> } {
  const emitted: Array<{ event: string; payload: unknown }> = [];
  return {
    id,
    emitted,
    emit(event: string, payload: unknown) {
      emitted.push({ event, payload });
      return true;
    },
  };
}

function createMockSupabase(tokenMap: Record<string, string>): SupabaseBackendService {
  return {
    isEnabled: () => true,
    verifyAuthToken: vi.fn(async (token?: string) => {
      if (!token || !(token in tokenMap)) return null;
      return { userId: tokenMap[token]!, avatarUrl: null };
    }),
    recordMatchStats: vi.fn(async () => {}),
  };
}

describe('admin routes', () => {
  let bundle: ServerBundle | null = null;

  afterEach(async () => {
    if (bundle) {
      await bundle.fastify.close();
      bundle = null;
    }
  });

  it('rejects unauthenticated and non-admin requests', async () => {
    const supabaseService = createMockSupabase({
      'admin-token': 'user-admin',
      'user-token': 'user-regular',
    });
    bundle = await createServer({
      supabaseService,
      adminUserIds: ['user-admin'],
    });

    const noAuth = await bundle.fastify.inject({ method: 'GET', url: '/admin/me' });
    expect(noAuth.statusCode).toBe(401);

    const nonAdmin = await bundle.fastify.inject({
      method: 'GET',
      url: '/admin/me',
      headers: { authorization: 'Bearer user-token' },
    });
    expect(nonAdmin.statusCode).toBe(403);

    const admin = await bundle.fastify.inject({
      method: 'GET',
      url: '/admin/me',
      headers: { authorization: 'Bearer admin-token' },
    });
    expect(admin.statusCode).toBe(200);
    expect(admin.json()).toEqual({ ok: true, userId: 'user-admin' });
  });

  it('returns overview, broadcasts notices, toggles maintenance, and force-closes rooms', async () => {
    const supabaseService = createMockSupabase({ 'admin-token': 'user-admin' });
    bundle = await createServer({
      supabaseService,
      adminUserIds: ['user-admin'],
    });

    const hostSocket = createFakeSocket('sock-1');
    const created = bundle.roomManager.createRoom(hostSocket, {
      gameId: 'tictactoe',
      nickname: 'Хост',
      turnTimerSec: 0,
      isPublic: false,
      gameConfig: {},
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const overviewRes = await bundle.fastify.inject({
      method: 'GET',
      url: '/admin/overview',
      headers: { authorization: 'Bearer admin-token' },
    });
    expect(overviewRes.statusCode).toBe(200);
    const overview = overviewRes.json();
    expect(overview.counts.roomsTotal).toBe(1);
    expect(overview.counts.roomsPrivate).toBe(1);
    expect(overview.rooms[0].code).toBe(created.code);

    const broadcastRes = await bundle.fastify.inject({
      method: 'POST',
      url: '/admin/broadcast',
      headers: { authorization: 'Bearer admin-token' },
      payload: { messageUk: 'Рестарт через 5 хвилин', severity: 'warning' },
    });
    expect(broadcastRes.statusCode).toBe(200);
    expect(broadcastRes.json()).toEqual({ ok: true, roomsNotified: 1, tournamentsNotified: 0 });
    expect(hostSocket.emitted.some((e) => e.event === 'room:notice')).toBe(true);

    const maintOn = await bundle.fastify.inject({
      method: 'POST',
      url: '/admin/maintenance',
      headers: { authorization: 'Bearer admin-token' },
      payload: { enabled: true },
    });
    expect(maintOn.statusCode).toBe(200);
    expect(maintOn.json()).toEqual({ ok: true, maintenanceMode: true });

    const blocked = bundle.roomManager.createRoom(createFakeSocket('sock-2'), {
      gameId: 'tictactoe',
      nickname: 'Інший',
      turnTimerSec: 0,
      isPublic: true,
      gameConfig: {},
    });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.code).toBe('MAINTENANCE_MODE');
    }

    const closeRes = await bundle.fastify.inject({
      method: 'DELETE',
      url: `/admin/rooms/${created.code}`,
      headers: { authorization: 'Bearer admin-token' },
    });
    expect(closeRes.statusCode).toBe(200);
    expect(bundle.roomManager.getActiveRoomCount()).toBe(0);
    expect(hostSocket.emitted.some((e) => e.event === 'room:kicked')).toBe(true);
  });

  it('toggles individual games, records activity log, and searches users', async () => {
    const supabaseService = createMockSupabase({ 'admin-token': 'user-admin' });
    supabaseService.searchAdminUsers = vi.fn(async () => [
      {
        id: 'user-admin',
        displayName: 'Адмін',
        discordUsername: 'admin_user',
        avatarUrl: null,
        createdAt: '2026-12-01T00:00:00Z',
        gamesPlayed: 5,
        wins: 4,
        losses: 1,
        draws: 0,
        trophiesCount: 0,
      },
      {
        id: 'u-1',
        displayName: 'Андрій',
        discordUsername: 'andrii',
        avatarUrl: null,
        createdAt: '2026-12-01T00:00:00Z',
        gamesPlayed: 10,
        wins: 7,
        losses: 2,
        draws: 1,
        trophiesCount: 1,
      },
    ]);
    bundle = await createServer({
      supabaseService,
      adminUserIds: ['user-admin'],
    });

    const toggleOff = await bundle.fastify.inject({
      method: 'POST',
      url: '/admin/games/durak/toggle',
      headers: { authorization: 'Bearer admin-token' },
      payload: { enabled: false },
    });
    expect(toggleOff.statusCode).toBe(200);
    expect(toggleOff.json().disabledGames).toContain('durak');

    const blockedDurak = bundle.roomManager.createRoom(createFakeSocket('sock-3'), {
      gameId: 'durak',
      nickname: 'Тест',
      turnTimerSec: 0,
      isPublic: true,
      gameConfig: {},
    });
    expect(blockedDurak.ok).toBe(false);
    if (!blockedDurak.ok) {
      expect(blockedDurak.code).toBe('GAME_DISABLED');
    }

    const usersRes = await bundle.fastify.inject({
      method: 'GET',
      url: '/admin/users?q=Андрій',
      headers: { authorization: 'Bearer admin-token' },
    });
    expect(usersRes.statusCode).toBe(200);
    const foundUsers = usersRes.json().users;
    expect(foundUsers).toHaveLength(2);
    expect(foundUsers[0]).toMatchObject({ id: 'user-admin', isAdmin: true });
    expect(foundUsers[1]).toMatchObject({ id: 'u-1', isAdmin: false });

    const overviewRes = await bundle.fastify.inject({
      method: 'GET',
      url: '/admin/overview',
      headers: { authorization: 'Bearer admin-token' },
    });
    expect(overviewRes.json().recentEvents.length).toBeGreaterThan(0);
  });
});
