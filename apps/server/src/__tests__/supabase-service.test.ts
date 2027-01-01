import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getUserMock, rpcMock, createClientMock } = vi.hoisted(() => {
  const getUser = vi.fn();
  const rpc = vi.fn();
  const createClient = vi.fn(() => ({
    auth: { getUser },
    rpc,
  }));
  return { getUserMock: getUser, rpcMock: rpc, createClientMock: createClient };
});

vi.mock('@supabase/supabase-js', () => ({
  createClient: createClientMock,
}));

import { createSupabaseBackendService } from '../supabase-service';

describe('createSupabaseBackendService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('stays disabled when env vars are missing and no-ops all methods', async () => {
    const svc = createSupabaseBackendService({});
    expect(svc.isEnabled()).toBe(false);
    expect(await svc.verifyAuthToken('tok')).toBeNull();
    await svc.recordMatchStats([{ userId: 'u1', gameId: 'chess', outcome: 'win' }]);
    await svc.recordTournamentTrophy!({
      userId: 'u1',
      gameId: 'chess',
      tournamentCode: 'ABCDEF',
      playersCount: 4,
      bestOf: 3,
    });
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it('verifies auth token, filters non-https avatars, and handles errors cleanly', async () => {
    const svc = createSupabaseBackendService({
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_ANON_KEY: 'anon-key',
    });
    expect(svc.isEnabled()).toBe(true);
    expect(await svc.verifyAuthToken('   ')).toBeNull();

    getUserMock.mockResolvedValueOnce({
      data: {
        user: {
          id: 'user-1',
          user_metadata: { avatar_url: 'https://cdn.discordapp.com/avatar.png' },
        },
      },
      error: null,
    });
    expect(await svc.verifyAuthToken('valid-token')).toEqual({
      userId: 'user-1',
      avatarUrl: 'https://cdn.discordapp.com/avatar.png',
    });

    getUserMock.mockResolvedValueOnce({
      data: {
        user: {
          id: 'user-2',
          user_metadata: { avatar_url: 'http://insecure.example.com/a.png' },
        },
      },
      error: null,
    });
    expect(await svc.verifyAuthToken('token-http-avatar')).toEqual({
      userId: 'user-2',
      avatarUrl: null,
    });

    getUserMock.mockResolvedValueOnce({
      data: { user: null },
      error: { message: 'Invalid JWT' },
    });
    expect(await svc.verifyAuthToken('bad-token')).toBeNull();

    getUserMock.mockRejectedValueOnce(new Error('Network down'));
    expect(await svc.verifyAuthToken('network-error')).toBeNull();
    expect(console.warn).toHaveBeenCalled();
  });

  it('skips stat writes when only anon key is configured', async () => {
    const svc = createSupabaseBackendService({
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_ANON_KEY: 'anon-key',
    });
    await svc.recordMatchStats([{ userId: 'u1', gameId: 'checkers', outcome: 'win' }]);
    await svc.recordTournamentTrophy!({
      userId: 'u1',
      gameId: 'checkers',
      tournamentCode: 'TRN001',
      playersCount: 4,
      bestOf: 1,
    });
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it('records match stats via primary RPC and falls back to legacy RPC when PGRST202/42883 occurs', async () => {
    const svc = createSupabaseBackendService({
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
    });

    rpcMock.mockResolvedValueOnce({ error: null });
    await svc.recordMatchStats([
      {
        userId: 'u1',
        gameId: 'chess',
        outcome: 'win',
        source: 'tournament',
        roomCode: 'TRN001',
        opponents: ['Олег'],
        reasonUk: 'Мат',
      },
    ]);
    expect(rpcMock).toHaveBeenCalledWith('record_player_match_result', {
      p_user_id: 'u1',
      p_game_id: 'chess',
      p_outcome: 'win',
      p_source: 'tournament',
      p_room_code: 'TRN001',
      p_opponents: ['Олег'],
      p_reason_uk: 'Мат',
    });

    // Missing RPC triggers fallback to increment_player_game_stat
    rpcMock
      .mockResolvedValueOnce({ error: { code: 'PGRST202', message: 'Not found' } })
      .mockResolvedValueOnce({ error: null });
    await svc.recordMatchStats([{ userId: 'u2', gameId: 'durak', outcome: 'loss' }]);
    expect(rpcMock).toHaveBeenLastCalledWith('increment_player_game_stat', {
      p_user_id: 'u2',
      p_game_id: 'durak',
      p_outcome: 'loss',
    });

    // Generic RPC error & thrown exception log warnings without throwing
    rpcMock.mockResolvedValueOnce({ error: { code: '50000', message: 'DB failure' } });
    rpcMock.mockRejectedValueOnce(new Error('Boom'));
    await svc.recordMatchStats([
      { userId: 'u3', gameId: 'uno', outcome: 'draw' },
      { userId: 'u4', gameId: 'uno', outcome: 'win' },
    ]);
    expect(console.warn).toHaveBeenCalledTimes(2);
  });

  it('records tournament trophy and logs warnings on RPC failure or exception', async () => {
    const svc = createSupabaseBackendService({
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
    });

    const trophy = {
      userId: 'u1',
      gameId: 'checkers' as const,
      tournamentCode: 'CUP123',
      playersCount: 8,
      bestOf: 3 as const,
    };

    rpcMock.mockResolvedValueOnce({ error: null });
    await svc.recordTournamentTrophy!(trophy);
    expect(rpcMock).toHaveBeenCalledWith('record_tournament_trophy', {
      p_user_id: 'u1',
      p_game_id: 'checkers',
      p_tournament_code: 'CUP123',
      p_players_count: 8,
      p_best_of: 3,
    });

    rpcMock.mockResolvedValueOnce({ error: { message: 'Trophy RPC failed' } });
    await svc.recordTournamentTrophy!(trophy);

    rpcMock.mockRejectedValueOnce(new Error('Connection reset'));
    await svc.recordTournamentTrophy!(trophy);
    expect(console.warn).toHaveBeenCalledTimes(2);
  });

  it('persists gameConfig via extended RPC and falls back to legacy RPC when not yet migrated', async () => {
    const svc = createSupabaseBackendService({
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
    });

    rpcMock.mockResolvedValueOnce({ error: null });
    await svc.recordMatchStats([
      {
        userId: 'u1',
        gameId: 'chess',
        outcome: 'win',
        source: 'room',
        roomCode: 'ABC123',
        opponents: ['Олег'],
        reasonUk: 'Мат',
        gameConfig: { variant: 'owl' },
      },
    ]);
    expect(rpcMock).toHaveBeenCalledWith('record_player_match_result', {
      p_user_id: 'u1',
      p_game_id: 'chess',
      p_outcome: 'win',
      p_source: 'room',
      p_room_code: 'ABC123',
      p_opponents: ['Олег'],
      p_reason_uk: 'Мат',
      p_game_config: { variant: 'owl' },
    });

    // Legacy fallback when extended signature with p_game_config is not deployed yet
    rpcMock
      .mockResolvedValueOnce({ error: { code: 'PGRST202', message: 'Not found' } })
      .mockResolvedValueOnce({ error: null });
    await svc.recordMatchStats([
      {
        userId: 'u2',
        gameId: 'checkers',
        outcome: 'win',
        gameConfig: { giveaway: true },
      },
    ]);
    expect(rpcMock).toHaveBeenLastCalledWith('record_player_match_result', {
      p_user_id: 'u2',
      p_game_id: 'checkers',
      p_outcome: 'win',
      p_source: 'room',
      p_room_code: null,
      p_opponents: [],
      p_reason_uk: null,
    });

    rpcMock
      .mockResolvedValueOnce({ error: { code: '42883', message: 'No matching function' } })
      .mockResolvedValueOnce({ error: null });
    await svc.recordTournamentTrophy!({
      userId: 'u1',
      gameId: 'chess',
      tournamentCode: 'OWL001',
      playersCount: 4,
      bestOf: 3,
      gameConfig: { variant: 'owl' },
    });
    expect(rpcMock).toHaveBeenLastCalledWith('record_tournament_trophy', {
      p_user_id: 'u1',
      p_game_id: 'chess',
      p_tournament_code: 'OWL001',
      p_players_count: 4,
      p_best_of: 3,
    });
  });
});
