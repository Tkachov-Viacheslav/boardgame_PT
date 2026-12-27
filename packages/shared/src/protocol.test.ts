import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  CLIENT_EVENT_SCHEMAS,
  GAME_REGISTRY,
  GameMovePayloadSchema,
  HostKickParticipantPayloadSchema,
  HostSetRolePayloadSchema,
  HostTransferHostPayloadSchema,
  HostUpdateBotPayloadSchema,
  REACTION_EMOJIS,
  RoomCreatePayloadSchema,
  RoomJoinPayloadSchema,
  RoomLeavePayloadSchema,
  RoomReactionPayloadSchema,
  RoomSelectTeamPayloadSchema,
  SmishnoMoveSchema,
  TURN_TIMER_OPTIONS,
  TournamentCreatePayloadSchema,
  TournamentHostForfeitMatchPayloadSchema,
  TournamentJoinPayloadSchema,
  TournamentKickParticipantPayloadSchema,
  TournamentSetRolePayloadSchema,
  getGamePlugin,
  listGameMetas,
  registerGamePlugin,
  requireGamePlugin,
  type AckResponse,
  type GamePlugin,
  type RoomSessionAckData,
} from './index';

afterEach(() => {
  GAME_REGISTRY.clear();
});

describe('RoomCreatePayloadSchema & RoomJoinPayloadSchema', () => {
  it('validates room:create payload and trims nickname', () => {
    const parsed = RoomCreatePayloadSchema.parse({
      nickname: '  Олена  ',
      gameId: 'checkers',
      turnTimerSec: 60,
      gameConfig: { flyingKings: true },
    });

    expect(parsed.nickname).toBe('Олена');
    expect(parsed.gameId).toBe('checkers');
    expect(parsed.turnTimerSec).toBe(60);
  });

  it('rejects invalid room:create timer and empty nickname with Ukrainian messages', () => {
    const emptyNick = RoomCreatePayloadSchema.safeParse({
      nickname: '   ',
      gameId: 'durak',
      turnTimerSec: 30,
    });
    expect(emptyNick.success).toBe(false);
    if (!emptyNick.success) {
      expect(emptyNick.error.issues[0]?.message).toContain('нікнейм');
    }

    const badTimer = RoomCreatePayloadSchema.safeParse({
      nickname: 'Тарас',
      gameId: 'durak',
      turnTimerSec: 45,
    });
    expect(badTimer.success).toBe(false);
    expect(TURN_TIMER_OPTIONS).toEqual([0, 30, 60, 90]);
  });

  it('normalizes room:join 6-char code to uppercase and validates format', () => {
    const valid = RoomJoinPayloadSchema.parse({
      code: ' k9p2xa ',
      nickname: 'Андрій',
      preferredRole: 'spectator',
    });
    expect(valid.code).toBe('K9P2XA');
    expect(valid.preferredRole).toBe('spectator');

    expect(RoomJoinPayloadSchema.safeParse({ code: 'SHORT' }).success).toBe(false);
    expect(RoomJoinPayloadSchema.safeParse({ code: 'AB_12!' }).success).toBe(false);
  });
});

describe('Game, host, and reaction protocol schemas', () => {
  it('accepts empty or undefined payloads on action-only events', () => {
    expect(RoomLeavePayloadSchema.parse({})).toEqual({});
    expect(RoomLeavePayloadSchema.parse(undefined)).toEqual({});
    expect(CLIENT_EVENT_SCHEMAS['game:start'].parse({})).toEqual({});
    expect(CLIENT_EVENT_SCHEMAS['game:restart'].parse(undefined)).toEqual({});
    expect(CLIENT_EVENT_SCHEMAS['host:togglePause'].parse({})).toEqual({});
    expect(CLIENT_EVENT_SCHEMAS['host:forceSkip'].parse({})).toEqual({});
    expect(CLIENT_EVENT_SCHEMAS['room:toggleNextGameQueue'].parse({})).toEqual({});
    expect(CLIENT_EVENT_SCHEMAS['host:draftNextPlayers'].parse(undefined)).toEqual({});
  });

  it('validates game:move and rejects missing move field', () => {
    const ok = GameMovePayloadSchema.safeParse({ move: { from: [2, 1], to: [3, 2] } });
    expect(ok.success).toBe(true);

    const missing = GameMovePayloadSchema.safeParse({});
    expect(missing.success).toBe(false);
  });

  it('validates host:setRole, host:transferHost, and room:reaction', () => {
    expect(
      HostSetRolePayloadSchema.parse({ targetPlayerId: ' p1 ', role: 'player' }),
    ).toEqual({ targetPlayerId: 'p1', role: 'player' });

    expect(HostTransferHostPayloadSchema.parse({ targetPlayerId: 'p2' })).toEqual({
      targetPlayerId: 'p2',
    });

    for (const emoji of REACTION_EMOJIS) {
      expect(RoomReactionPayloadSchema.parse({ emoji })).toEqual({ emoji });
    }
    expect(RoomReactionPayloadSchema.parse({ emoji: 'beaver:stop' })).toEqual({
      emoji: 'beaver:stop',
    });
    expect(RoomReactionPayloadSchema.parse({ emoji: 'horse:chill' })).toEqual({
      emoji: 'horse:chill',
    });
    expect(RoomReactionPayloadSchema.parse({ emoji: 'royal-owl:bullseye' })).toEqual({
      emoji: 'royal-owl:bullseye',
    });
    expect(RoomReactionPayloadSchema.parse({ emoji: 'royal-owl:laugh' })).toEqual({
      emoji: 'royal-owl:laugh',
    });
    expect(RoomReactionPayloadSchema.parse({ emoji: 'royal-owl:freeze' })).toEqual({
      emoji: 'royal-owl:freeze',
    });
    expect(RoomReactionPayloadSchema.parse({ emoji: 'owls:book' })).toEqual({
      emoji: 'owls:book',
    });
    expect(RoomReactionPayloadSchema.parse({ emoji: 'owls:crossbow' })).toEqual({
      emoji: 'owls:crossbow',
    });
    expect(RoomReactionPayloadSchema.parse({ emoji: 'cat:gg' })).toEqual({
      emoji: 'cat:gg',
    });
    expect(RoomReactionPayloadSchema.parse({ emoji: 'cat:focus' })).toEqual({
      emoji: 'cat:focus',
    });
    expect(RoomReactionPayloadSchema.parse({ emoji: 'cat:hiss' })).toEqual({
      emoji: 'cat:hiss',
    });
    expect(RoomReactionPayloadSchema.safeParse({ emoji: 'beaver:unknown' }).success).toBe(false);
    expect(RoomReactionPayloadSchema.safeParse({ emoji: 'royal-owl:unknown' }).success).toBe(false);
    expect(RoomReactionPayloadSchema.safeParse({ emoji: 'cat:unknown' }).success).toBe(false);
    expect(RoomReactionPayloadSchema.safeParse({ emoji: '🚀' }).success).toBe(false);

    expect(RoomSelectTeamPayloadSchema.parse({ teamIndex: 0 })).toEqual({ teamIndex: 0 });
    expect(RoomSelectTeamPayloadSchema.parse({ teamIndex: 1 })).toEqual({ teamIndex: 1 });
    expect(RoomSelectTeamPayloadSchema.safeParse({ teamIndex: 2 }).success).toBe(false);
    expect(RoomSelectTeamPayloadSchema.safeParse({ teamIndex: '0' }).success).toBe(false);
  });
});

describe('Typed AckResponse and GamePlugin registry', () => {
  it('supports void and data-carrying AckResponse unions', () => {
    const emptyOk: AckResponse = { ok: true };
    const sessionOk: AckResponse<RoomSessionAckData> = {
      ok: true,
      code: 'ABCDEF',
      playerId: 'p1',
      sessionToken: 'tok-1',
    };
    const errRes: AckResponse<RoomSessionAckData> = {
      ok: false,
      code: 'ROOM_FULL',
      errorUk: 'Кімната вже заповнена',
    };

    expect(emptyOk.ok).toBe(true);
    expect(sessionOk.ok && sessionOk.code).toBe('ABCDEF');
    expect(!errRes.ok && errRes.errorUk).toBe('Кімната вже заповнена');
  });

  it('registers and retrieves strongly-typed GamePlugin instances', () => {
    const configSchema = z
      .object({ mandatoryCapture: z.boolean().default(true) })
      .default({ mandatoryCapture: true });
    const moveSchema = z.object({ step: z.number().int() });

    const mockPlugin: GamePlugin<
      z.infer<typeof configSchema>,
      { turn: string },
      z.infer<typeof moveSchema>,
      { myTurn: boolean }
    > = {
      meta: {
        id: 'checkers',
        titleUk: 'Шашки',
        descriptionUk: 'Класичні шашки на дошці 8x8',
        minPlayers: 2,
        maxPlayers: 2,
      },
      configSchema,
      moveSchema,
      createInitialState: (players) => ({ turn: players[0]?.id ?? '' }),
      getTimerTargetPlayerId: (state) => state.turn,
      validateMove: () => ({ valid: true }),
      applyMove: (state) => state,
      applyTimeoutOrSkip: (state) => ({
        nextState: state,
        noticeUk: 'Час ходу вичерпано',
      }),
      handlePlayerRemoved: (state) => ({ nextState: state }),
      getView: (state, viewerId) => ({ myTurn: state.turn === viewerId }),
      getResult: () => null,
    };

    registerGamePlugin(mockPlugin);
    expect(getGamePlugin('checkers')?.meta.titleUk).toBe('Шашки');
    expect(requireGamePlugin('checkers').meta.id).toBe('checkers');
    expect(listGameMetas()).toHaveLength(1);
    expect(() => requireGamePlugin('durak')).toThrow(/durak/);
  });
});

describe('Tournament protocol schemas', () => {
  it('validates tournament:create, tournament:join, and rejects non-tournament games', () => {
    const created = TournamentCreatePayloadSchema.parse({
      nickname: '  Організатор  ',
      gameId: 'chess',
      bestOf: 3,
      turnTimerSec: 60,
    });
    expect(created.nickname).toBe('Організатор');
    expect(created.bestOf).toBe(3);
    expect(created.hostRole).toBe('player');

    expect(
      TournamentCreatePayloadSchema.safeParse({
        nickname: 'Гравець',
        gameId: 'roulette',
        bestOf: 1,
        turnTimerSec: 0,
      }).success,
    ).toBe(false);

    expect(
      TournamentCreatePayloadSchema.safeParse({
        nickname: 'Гравець',
        gameId: 'chess',
        bestOf: 7,
        turnTimerSec: 0,
      }).success,
    ).toBe(false);

    const joined = TournamentJoinPayloadSchema.parse({
      code: ' ab12cd ',
      nickname: 'Учасник',
      preferredRole: 'spectator',
    });
    expect(joined.code).toBe('AB12CD');
    expect(joined.preferredRole).toBe('spectator');
    expect(TournamentJoinPayloadSchema.safeParse({ code: '123' }).success).toBe(false);
  });

  it('validates tournament action and match event schemas', () => {
    expect(CLIENT_EVENT_SCHEMAS['tournament:leave'].parse(undefined)).toEqual({});
    expect(CLIENT_EVENT_SCHEMAS['tournament:start'].parse({})).toEqual({});
    expect(CLIENT_EVENT_SCHEMAS['tournament:restart'].parse(undefined)).toEqual({});
    expect(
      CLIENT_EVENT_SCHEMAS['tournament:watchMatch'].parse({ matchId: 'r0-m0' }),
    ).toEqual({ matchId: 'r0-m0' });
    expect(
      CLIENT_EVENT_SCHEMAS['tournament:watchMatch'].parse({ matchId: null }),
    ).toEqual({ matchId: null });
    expect(
      CLIENT_EVENT_SCHEMAS['tournament:move'].safeParse({ move: { from: 0, to: 1 } })
        .success,
    ).toBe(true);
    expect(CLIENT_EVENT_SCHEMAS['tournament:move'].safeParse({}).success).toBe(false);
    expect(
      CLIENT_EVENT_SCHEMAS['tournament:hostForfeitMatch'].safeParse({
        matchId: 'r0-m0',
        winnerId: 'p1',
      }).success,
    ).toBe(true);
  });

  it('enforces max length limits on string ID fields in room, tournament, and smishno schemas', () => {
    const over128 = 'x'.repeat(129);
    const over32 = 'm'.repeat(33);

    expect(HostSetRolePayloadSchema.safeParse({ targetPlayerId: over128, role: 'player' }).success).toBe(false);
    expect(HostTransferHostPayloadSchema.safeParse({ targetPlayerId: over128 }).success).toBe(false);
    expect(HostKickParticipantPayloadSchema.safeParse({ targetPlayerId: over128 }).success).toBe(false);
    expect(HostUpdateBotPayloadSchema.safeParse({ targetPlayerId: over128, difficulty: 'easy' }).success).toBe(false);

    expect(TournamentSetRolePayloadSchema.safeParse({ targetPlayerId: over128, role: 'player' }).success).toBe(false);
    expect(TournamentKickParticipantPayloadSchema.safeParse({ targetPlayerId: over128 }).success).toBe(false);
    expect(TournamentHostForfeitMatchPayloadSchema.safeParse({ matchId: over32, winnerId: 'p1' }).success).toBe(false);
    expect(TournamentHostForfeitMatchPayloadSchema.safeParse({ matchId: 'r0-m0', winnerId: over128 }).success).toBe(false);

    expect(SmishnoMoveSchema.safeParse({ type: 'submit_white', cardId: over128 }).success).toBe(false);
    expect(SmishnoMoveSchema.safeParse({ type: 'reveal_entry', entryId: over128 }).success).toBe(false);
    expect(SmishnoMoveSchema.safeParse({ type: 'cast_vote', entryId: over128 }).success).toBe(false);
    expect(SmishnoMoveSchema.safeParse({ type: 'submit_white', cardId: 'w-1' }).success).toBe(true);
  });
});
