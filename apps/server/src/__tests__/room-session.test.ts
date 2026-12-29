import {
  durakPlugin,
  registerGamePlugin,
  smishnoPlugin,
  type RoomNoticeEvent,
  type RoomReactionEvent,
  type RoomStateView,
} from '@boardgame/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RoomManager } from '../room-manager';
import { RoomSession } from '../room-session';
import type { ParticipantSocket } from '../room-types';
import { registerMockPlugins } from './mock-plugin';

interface MockSocketBundle {
  socket: ParticipantSocket;
  states: RoomStateView[];
  notices: RoomNoticeEvent[];
  reactions: RoomReactionEvent[];
}

function createMockSocket(id: string): MockSocketBundle {
  const states: RoomStateView[] = [];
  const notices: RoomNoticeEvent[] = [];
  const reactions: RoomReactionEvent[] = [];

  const socket: ParticipantSocket = {
    id,
    emit(event, ...args) {
      if (event === 'room:state') states.push(args[0] as RoomStateView);
      if (event === 'room:notice') notices.push(args[0] as RoomNoticeEvent);
      if (event === 'room:reaction') reactions.push(args[0] as RoomReactionEvent);
      return true;
    },
  };

  return { socket, states, notices, reactions };
}

describe('RoomSession & RoomManager', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T12:00:00.000Z'));
    registerMockPlugins();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('creates room, seats players up to maxPlayers, and reconnects via sessionToken without nickname', () => {
    const s1 = createMockSocket('s1');
    const s2 = createMockSocket('s2');
    const s3 = createMockSocket('s3');
    const s2Re = createMockSocket('s2-re');

    const room = new RoomSession({
      code: 'ABC123',
      gameId: 'checkers',
      turnTimerSec: 30,
      hostNickname: 'Олена',
      hostSocket: s1.socket,
    });

    const missingNick = room.join({ socket: s2.socket });
    expect(missingNick).toEqual({
      ok: false,
      code: 'NICKNAME_REQUIRED',
      errorUk: 'Введіть нікнейм для входу в кімнату',
    });

    const p2 = room.join({ socket: s2.socket, nickname: 'Іван' });
    expect(p2.ok).toBe(true);
    if (!p2.ok) throw new Error('Expected join ok');
    expect(p2.state?.me.role).toBe('player');

    // Checkers maxPlayers = 2 -> 3rd participant becomes spectator
    const p3 = room.join({ socket: s3.socket, nickname: 'Глядач' });
    expect(p3.ok).toBe(true);
    if (!p3.ok) throw new Error('Expected join ok');
    expect(p3.state?.me.role).toBe('spectator');

    // Disconnect & auto-reconnect p2 using ONLY sessionToken (no nickname)
    room.disconnectSocket('s2');
    expect(room.getStateForParticipant(p2.playerId).participants.find((p) => p.id === p2.playerId)?.isConnected).toBe(false);

    const reconnected = room.join({ socket: s2Re.socket, sessionToken: p2.sessionToken });
    expect(reconnected.ok).toBe(true);
    if (!reconnected.ok) throw new Error('Expected reconnect ok');
    expect(reconnected.playerId).toBe(p2.playerId);
    expect(reconnected.state?.me.role).toBe('player');
    expect(reconnected.state?.participants.find((p) => p.id === p2.playerId)?.isConnected).toBe(true);

    room.dispose();
  });

  it('handles lobby & mid-game setRole, pause blocking moves, and forceSkip', () => {
    const s1 = createMockSocket('s1');
    const s2 = createMockSocket('s2');
    const s3 = createMockSocket('s3');

    const room = new RoomSession({
      code: 'DUR123',
      gameId: 'durak',
      turnTimerSec: 30,
      hostNickname: 'Хост',
      hostSocket: s1.socket,
    });
    const hostId = room.getHostId();
    const j2 = room.join({ socket: s2.socket, nickname: 'Гравець2' });
    const j3 = room.join({ socket: s3.socket, nickname: 'Глядач', preferredRole: 'spectator' });
    if (!j2.ok || !j3.ok) throw new Error('Join failed');

    // Lobby: spectator -> player, then player -> spectator with clean compacted seats
    expect(room.setRole(hostId, j3.playerId, 'player')).toEqual({ ok: true });
    expect(room.setRole(hostId, j2.playerId, 'spectator')).toEqual({ ok: true });
    const lobbyPlayers = room
      .getStateForParticipant(hostId)
      .participants.filter((p) => p.role === 'player');
    expect(lobbyPlayers.map((p) => p.seatIndex)).toEqual([0, 1]);

    // Start game with Host & j3
    expect(room.startGame(hostId)).toEqual({ ok: true });
    expect(room.getStatus()).toBe('playing');

    // Mid-game: spectator -> player must be blocked
    const addMidGame = room.setRole(hostId, j2.playerId, 'player');
    expect(addMidGame).toEqual({
      ok: false,
      code: 'CANNOT_ADD_PLAYER_MID_GAME',
      errorUk: 'Не можна додати гравця під час активної партії',
    });

    // Pause blocks moves and freezes timer
    vi.advanceTimersByTime(10_000);
    expect(room.togglePause(hostId)).toEqual({ ok: true });
    expect(room.applyMove(hostId, { type: 'step' })).toEqual({
      ok: false,
      code: 'GAME_PAUSED',
      errorUk: 'Гра зараз на паузі',
    });
    expect(room.getStateForParticipant(hostId).timer.paused).toBe(true);
    expect(room.getStateForParticipant(hostId).timer.remainingMs).toBe(20_000);

    // Resume & forceSkip
    expect(room.togglePause(hostId)).toEqual({ ok: true });
    expect(room.forceSkip(hostId)).toEqual({ ok: true });
    expect(s1.notices.some((n) => n.type === 'warning')).toBe(true);
    expect(room.getStateForParticipant(hostId).timer.targetPlayerId).toBe(j3.playerId);

    // Mid-game: player -> spectator calls handlePlayerRemoved and finishes 2-player match
    expect(room.setRole(hostId, j3.playerId, 'spectator')).toEqual({ ok: true });
    expect(room.getStatus()).toBe('finished');
    expect(room.getResult()?.winnerId).toBe(hostId);

    room.dispose();
  });

  it('auto-transfers host after 90s disconnect and cancels if host reconnects earlier', () => {
    const s1 = createMockSocket('s1');
    const s1Re = createMockSocket('s1-re');
    const s2 = createMockSocket('s2');
    const s3 = createMockSocket('s3');

    const room = new RoomSession({
      code: 'HST900',
      gameId: 'durak',
      turnTimerSec: 0,
      hostNickname: 'Хост',
      hostSocket: s1.socket,
    });
    const hostId = room.getHostId();
    const hostToken = room.getHostSessionAck().sessionToken;
    const spec = room.join({ socket: s3.socket, nickname: 'Глядач', preferredRole: 'spectator' });
    const player = room.join({ socket: s2.socket, nickname: 'Гравець2' });
    if (!spec.ok || !player.ok) throw new Error('Join failed');

    // Disconnect host, advance 89s, reconnect -> host stays host
    room.disconnectSocket('s1');
    vi.advanceTimersByTime(89_000);
    expect(room.getHostId()).toBe(hostId);
    room.join({ socket: s1Re.socket, sessionToken: hostToken });
    vi.advanceTimersByTime(5_000);
    expect(room.getHostId()).toBe(hostId);

    // Disconnect host again, wait full 90s -> transfers to connected player (preferred over spectator)
    room.disconnectSocket('s1-re');
    vi.advanceTimersByTime(90_000);
    expect(room.getHostId()).toBe(player.playerId);
    expect(s2.notices.some((n) => n.messageUk.includes('Права хоста автоматично передано'))).toBe(
      true,
    );

    room.dispose();
  });

  it('enforces 2-second reaction anti-spam cooldown', () => {
    const s1 = createMockSocket('s1');
    const room = new RoomSession({
      code: 'RCT111',
      gameId: 'checkers',
      turnTimerSec: 0,
      hostNickname: 'Хост',
      hostSocket: s1.socket,
    });
    const hostId = room.getHostId();

    expect(room.sendReaction(hostId, '🔥')).toEqual({ ok: true });
    expect(s1.reactions).toHaveLength(1);

    vi.advanceTimersByTime(1_999);
    expect(room.sendReaction(hostId, '👏')).toEqual({
      ok: false,
      code: 'RATE_LIMITED',
      errorUk: 'Зачекайте 2 секунди перед наступною реакцією',
    });

    vi.advanceTimersByTime(1);
    expect(room.sendReaction(hostId, '👏')).toEqual({ ok: true });
    expect(s1.reactions).toHaveLength(2);

    room.dispose();
  });

  it('cleans up empty rooms after 15 minutes in RoomManager and cancels GC on reconnect', () => {
    const manager = new RoomManager();
    const s1 = createMockSocket('s1');
    const s1Re = createMockSocket('s1-re');

    const created = manager.createRoom(s1.socket, {
      nickname: 'Хост',
      gameId: 'checkers',
      turnTimerSec: 30,
    });
    if (!created.ok) throw new Error('Create failed');
    expect(manager.getActiveRoomCount()).toBe(1);

    // Disconnect -> empty timer starts, reconnect at 14m cancels GC
    manager.handleDisconnect('s1');
    vi.advanceTimersByTime(14 * 60 * 1000);
    expect(manager.getActiveRoomCount()).toBe(1);

    const rejoined = manager.joinRoom(s1Re.socket, {
      code: created.code,
      sessionToken: created.sessionToken,
    });
    expect(rejoined.ok).toBe(true);

    vi.advanceTimersByTime(20 * 60 * 1000);
    expect(manager.getActiveRoomCount()).toBe(1);

    // Disconnect again -> cleaned up at exact 15 minutes (900_000 ms)
    manager.handleDisconnect('s1-re');
    vi.advanceTimersByTime(15 * 60 * 1000 - 1);
    expect(manager.getActiveRoomCount()).toBe(1);

    vi.advanceTimersByTime(1);
    expect(manager.getActiveRoomCount()).toBe(0);

    manager.dispose();
  });

  it('allows host to switch game in lobby, trims excess players to spectators, and blocks non-host or mid-game switch', () => {
    const s1 = createMockSocket('s1');
    const s2 = createMockSocket('s2');
    const s3 = createMockSocket('s3');

    const room = new RoomSession({
      code: 'SWG100',
      gameId: 'durak',
      turnTimerSec: 30,
      hostNickname: 'Хост',
      hostSocket: s1.socket,
      gameConfig: { winAtTurn: 5 },
    });
    const hostId = room.getHostId();
    const j2 = room.join({ socket: s2.socket, nickname: 'Гравець2' });
    const j3 = room.join({ socket: s3.socket, nickname: 'Гравець3' });
    if (!j2.ok || !j3.ok) throw new Error('Join failed');

    expect(room.updateSettings(j2.playerId, { gameId: 'checkers' })).toEqual({
      ok: false,
      code: 'FORBIDDEN',
      errorUk: 'Тільки хост може виконати цю дію',
    });

    expect(room.updateSettings(hostId, { gameId: 'checkers' })).toEqual({ ok: true });
    const hostState = room.getStateForParticipant(hostId);
    expect(hostState.gameId).toBe('checkers');
    expect(hostState.gameConfig).toEqual({});

    const seatedPlayers = hostState.participants.filter((p) => p.role === 'player');
    const spectators = hostState.participants.filter((p) => p.role === 'spectator');
    expect(seatedPlayers.map((p) => p.seatIndex)).toEqual([0, 1]);
    expect(seatedPlayers.some((p) => p.id === hostId)).toBe(true);
    expect(spectators).toHaveLength(1);

    expect(room.startGame(hostId)).toEqual({ ok: true });
    expect(room.updateSettings(hostId, { gameId: 'durak' })).toEqual({
      ok: false,
      code: 'INVALID_STATE',
      errorUk: 'Налаштування можна змінювати лише у лобі',
    });

    room.dispose();
  });

  it('allows host, player, and spectator to update nickname in lobby and rejects mid-game', () => {
    const s1 = createMockSocket('s1');
    const s2 = createMockSocket('s2');
    const s3 = createMockSocket('s3');

    const room = new RoomSession({
      code: 'NCK100',
      gameId: 'checkers',
      turnTimerSec: 30,
      hostNickname: 'Хост',
      hostSocket: s1.socket,
    });
    const hostId = room.getHostId();
    const j2 = room.join({ socket: s2.socket, nickname: 'Гравець2' });
    const j3 = room.join({ socket: s3.socket, nickname: 'Глядач3', preferredRole: 'spectator' });
    if (!j2.ok || !j3.ok) throw new Error('Join failed');

    expect(room.updateNickname(hostId, '  НовийХост  ')).toEqual({ ok: true });
    expect(room.updateNickname(j2.playerId, 'Олена')).toEqual({ ok: true });
    expect(room.updateNickname(j3.playerId, 'Богдан')).toEqual({ ok: true });
    expect(room.updateNickname(j2.playerId, 'Олена')).toEqual({ ok: true });

    expect(room.updateNickname(j2.playerId, '   ')).toEqual({
      ok: false,
      code: 'INVALID_NICKNAME',
      errorUk: 'Введіть нікнейм',
    });

    const views = room.getStateForParticipant(hostId).participants;
    expect(views.find((p) => p.id === hostId)?.nickname).toBe('НовийХост');
    expect(views.find((p) => p.id === j2.playerId)?.nickname).toBe('Олена');
    expect(views.find((p) => p.id === j3.playerId)?.nickname).toBe('Богдан');

    expect(room.startGame(hostId)).toEqual({ ok: true });
    expect(room.updateNickname(j2.playerId, 'ПісляСтарту')).toEqual({
      ok: false,
      code: 'INVALID_STATE',
      errorUk: 'Нікнейм можна змінювати лише у лобі',
    });

    room.dispose();
  });

  it('supports team selection in durak 2v2 mode, enforces team caps, and orders seats alternately', () => {
    const s1 = createMockSocket('s1');
    const s2 = createMockSocket('s2');
    const s3 = createMockSocket('s3');
    const s4 = createMockSocket('s4');

    const room = new RoomSession({
      code: 'TM2200',
      gameId: 'durak',
      turnTimerSec: 30,
      hostNickname: 'Хост',
      hostSocket: s1.socket,
    });
    const hostId = room.getHostId();
    const j2 = room.join({ socket: s2.socket, nickname: 'Гравець2' });
    const j3 = room.join({ socket: s3.socket, nickname: 'Гравець3' });
    const j4 = room.join({ socket: s4.socket, nickname: 'Глядач4', preferredRole: 'spectator' });
    if (!j2.ok || !j3.ok || !j4.ok) throw new Error('Join failed');

    expect(room.updateSettings(hostId, { gameConfig: { teamMode: true } })).toEqual({ ok: true });

    // Host (0) -> team 0, j2 (1) -> team 1, j3 (2) -> team 0
    // Move j3 from team 0 to team 1 -> now team0=[host], team1=[j2, j3]
    expect(room.selectTeam(j3.playerId, 1)).toEqual({ ok: true });
    expect(room.selectTeam(j4.playerId, 1)).toEqual({
      ok: false,
      code: 'TEAM_FULL',
      errorUk: 'Команда 2 вже заповнена (2/2)',
    });

    // Incomplete teams (1 vs 2) cannot start
    expect(room.startGame(hostId)).toEqual({
      ok: false,
      code: 'INVALID_TEAM_SETUP',
      errorUk: 'Для режиму «2 на 2» потрібно по 2 гравці в Команді 1 та Команді 2',
    });

    // Spectator j4 joins team 0 directly -> team0=[host, j4], team1=[j2, j3]
    expect(room.selectTeam(j4.playerId, 0)).toEqual({ ok: true });
    const views = room.getStateForParticipant(hostId).participants.filter((p) => p.role === 'player');
    expect(views.map((p) => [p.id, p.seatIndex, p.teamIndex])).toEqual([
      [hostId, 0, 0],
      [j2.playerId, 1, 1],
      [j4.playerId, 2, 0],
      [j3.playerId, 3, 1],
    ]);

    expect(room.startGame(hostId)).toEqual({ ok: true });
    expect(room.restartGame(hostId)).toEqual({ ok: true });

    // Disabling teamMode clears teamIndex
    expect(room.updateSettings(hostId, { gameConfig: { teamMode: false } })).toEqual({ ok: true });
    const afterClear = room.getStateForParticipant(hostId).participants;
    expect(afterClear.every((p) => p.teamIndex === null)).toBe(true);

    room.dispose();
  });

  it('supports spectator next-game queue across match lifecycle and random player drafting', () => {
    const s1 = createMockSocket('s1');
    const s2 = createMockSocket('s2');
    const s3 = createMockSocket('s3');
    const s4 = createMockSocket('s4');
    const s5 = createMockSocket('s5');

    const room = new RoomSession({
      code: 'QUE100',
      gameId: 'checkers',
      turnTimerSec: 30,
      hostNickname: 'Хост',
      hostSocket: s1.socket,
    });
    const hostId = room.getHostId();
    const j2 = room.join({ socket: s2.socket, nickname: 'Гравець2' });
    const j3 = room.join({ socket: s3.socket, nickname: 'Глядач3', preferredRole: 'spectator' });
    const j4 = room.join({ socket: s4.socket, nickname: 'Глядач4', preferredRole: 'spectator' });
    const j5 = room.join({ socket: s5.socket, nickname: 'Глядач5', preferredRole: 'spectator' });
    if (!j2.ok || !j3.ok || !j4.ok || !j5.ok) throw new Error('Join failed');

    expect(room.toggleNextGameQueue(j2.playerId)).toEqual({
      ok: false,
      code: 'NOT_A_SPECTATOR',
      errorUk: 'Лише глядачі можуть записатися в чергу на наступну партію',
    });

    expect(room.draftNextPlayers(hostId)).toEqual({
      ok: false,
      code: 'QUEUE_EMPTY',
      errorUk: 'Немає підключених глядачів у списку охочих',
    });

    // Spectators can toggle queue during active game and state persists into lobby
    expect(room.startGame(hostId)).toEqual({ ok: true });
    expect(room.toggleNextGameQueue(j3.playerId)).toEqual({ ok: true });
    expect(room.toggleNextGameQueue(j4.playerId)).toEqual({ ok: true });
    expect(room.toggleNextGameQueue(j5.playerId)).toEqual({ ok: true });
    expect(room.toggleNextGameQueue(j5.playerId)).toEqual({ ok: true }); // toggle off
    expect(room.draftNextPlayers(hostId)).toEqual({
      ok: false,
      code: 'INVALID_STATE',
      errorUk: 'Випадковий вибір доступний лише у лобі',
    });

    expect(room.restartGame(hostId)).toEqual({ ok: true });
    expect(room.toggleNextGameQueue(j5.playerId)).toEqual({ ok: true }); // queued: j3, j4, j5

    // Non-host cannot draft
    expect(room.draftNextPlayers(j3.playerId)).toEqual({
      ok: false,
      code: 'FORBIDDEN',
      errorUk: 'Тільки хост може виконати цю дію',
    });

    // Full table (2 seats) with 3 queued spectators -> rotates 2 players, keeps 1 unselected in queue
    expect(room.draftNextPlayers(hostId, () => 0)).toEqual({ ok: true });
    const afterFullDraft = room.getStateForParticipant(hostId).participants;
    const draftedPlayers = afterFullDraft.filter((p) => p.role === 'player');
    const remainingQueued = afterFullDraft.filter((p) => p.role === 'spectator' && p.wantsNextGame);
    expect(draftedPlayers).toHaveLength(2);
    expect(draftedPlayers.every((p) => !p.wantsNextGame)).toBe(true);
    expect(remainingQueued).toHaveLength(1);

    // Free slots mode: switch to 4-player game (durak 2v2) and fill remaining seats from queue
    expect(room.updateSettings(hostId, { gameId: 'durak', gameConfig: { teamMode: true } })).toEqual({
      ok: true,
    });
    const offlineSpec = afterFullDraft.find((p) => p.role === 'spectator' && p.wantsNextGame);
    expect(offlineSpec).toBeDefined();
    expect(room.draftNextPlayers(hostId, () => 0.5)).toEqual({ ok: true });
    const teamViews = room
      .getStateForParticipant(hostId)
      .participants.filter((p) => p.role === 'player');
    expect(teamViews).toHaveLength(3);
    expect(teamViews.some((p) => p.id === offlineSpec!.id)).toBe(true);

    room.dispose();
  });

  it('tracks series wins, rotates seats on rematch, and resets wins when game changes', () => {
    const s1 = createMockSocket('s1');
    const s2 = createMockSocket('s2');

    const room = new RoomSession({
      code: 'REM123',
      gameId: 'checkers',
      turnTimerSec: 0,
      hostNickname: 'Хост',
      hostSocket: s1.socket,
      isPublic: true,
    });
    const hostId = room.getHostId();
    expect(room.getPublicSummary()).toEqual({
      code: 'REM123',
      gameId: 'checkers',
      hostNickname: 'Хост',
      playerCount: 1,
      maxPlayers: 2,
      turnTimerSec: 0,
      gameConfig: {},
    });

    const join2 = room.join({ socket: s2.socket, nickname: 'Гість' });
    if (!join2.ok) throw new Error('Join failed');
    const guestId = join2.playerId;

    // Room is full (2/2) -> no longer listed in public lobbies
    expect(room.getPublicSummary()).toBeNull();

    // Cannot rematch from lobby
    expect(room.rematchGame(hostId).ok).toBe(false);

    expect(room.startGame(hostId)).toEqual({ ok: true });
    expect(room.getPublicSummary()).toBeNull();
    const afterStart = room.getStateForParticipant(hostId);
    expect(afterStart.participants.map((p) => ({ id: p.id, seat: p.seatIndex }))).toEqual([
      { id: hostId, seat: 0 },
      { id: guestId, seat: 1 },
    ]);
    expect(afterStart.gameView).toMatchObject({ activePlayerId: hostId });

    // Host moves first and wins
    expect(room.applyMove(hostId, { type: 'win' })).toEqual({ ok: true });
    expect(room.getStatus()).toBe('finished');
    const afterWin = room.getStateForParticipant(hostId);
    expect(afterWin.participants.find((p) => p.id === hostId)?.wins).toBe(1);
    expect(afterWin.participants.find((p) => p.id === guestId)?.wins).toBe(0);

    // Guest proposes rematch -> status stays finished with active rematchOffer
    expect(room.rematchGame(guestId)).toEqual({ ok: true });
    expect(room.getStatus()).toBe('finished');
    expect(room.getStateForParticipant(hostId).rematchOffer).toEqual({
      fromPlayerId: guestId,
      fromNickname: 'Гість',
      acceptedByIds: [guestId],
      requiredCount: 2,
    });

    // Host declines -> rematchOffer cleared, stays finished
    expect(room.respondRematch(hostId, false)).toEqual({ ok: true });
    expect(room.getStatus()).toBe('finished');
    expect(room.getStateForParticipant(hostId).rematchOffer).toBeNull();

    // Host proposes rematch and guest accepts -> rotates seats & starts playing
    expect(room.rematchGame(hostId)).toEqual({ ok: true });
    expect(room.respondRematch(guestId, true)).toEqual({ ok: true });
    expect(room.getStatus()).toBe('playing');
    const afterRematch = room.getStateForParticipant(hostId);
    expect(afterRematch.rematchOffer).toBeNull();
    expect(afterRematch.participants.find((p) => p.id === guestId)?.seatIndex).toBe(0);
    expect(afterRematch.participants.find((p) => p.id === hostId)?.seatIndex).toBe(1);

    // Guest now moves first and wins via resign or move
    expect(room.applyMove(guestId, { type: 'win' })).toEqual({ ok: true });
    const afterSecondWin = room.getStateForParticipant(hostId);
    expect(afterSecondWin.participants.find((p) => p.id === hostId)?.wins).toBe(1);
    expect(afterSecondWin.participants.find((p) => p.id === guestId)?.wins).toBe(1);

    // Returning to lobby preserves wins, switching game resets wins
    expect(room.restartGame(hostId)).toEqual({ ok: true });
    expect(
      room.getStateForParticipant(hostId).participants.find((p) => p.id === hostId)?.wins,
    ).toBe(1);

    expect(room.updateSettings(hostId, { gameId: 'durak', isPublic: false })).toEqual({ ok: true });
    const afterSwitch = room.getStateForParticipant(hostId);
    expect(afterSwitch.isPublic).toBe(false);
    expect(afterSwitch.participants.every((p) => p.wins === 0)).toBe(true);
    expect(room.getPublicSummary()).toBeNull();

    room.dispose();
  });

  it('merges sequential partial gameConfig patches in updateSettings and broadcasts updated room:state', () => {
    registerGamePlugin(durakPlugin);
    const s1 = createMockSocket('s1');
    const s2 = createMockSocket('s2');
    const room = new RoomSession({
      code: 'CFG100',
      gameId: 'durak',
      turnTimerSec: 60,
      hostNickname: 'Хост',
      hostSocket: s1.socket,
      isPublic: false,
    });
    const hostId = room.getHostId();
    const join2 = room.join({ socket: s2.socket, nickname: 'Гість' });
    if (!join2.ok) throw new Error('Join failed');

    try {
      expect(room.updateSettings(hostId, { gameConfig: { transferable: true } })).toEqual({ ok: true });
      expect(room.updateSettings(hostId, { gameConfig: { deckSize: 52, jokers: true } })).toEqual({
        ok: true,
      });

      const afterMerge = s2.states[s2.states.length - 1]!;
      expect(afterMerge.gameConfig).toEqual({
        transferable: true,
        deckSize: 52,
        teamMode: false,
        neighborsOnly: false,
        jokers: true,
        cheatMode: false,
        cheatPenalty: 'return',
      });

      expect(
        room.updateSettings(hostId, {
          gameConfig: { deckSize: 36 },
          turnTimerSec: 30,
          isPublic: true,
        }),
      ).toEqual({ ok: true });

      const afterReset = room.getStateForParticipant(hostId);
      expect(afterReset.gameConfig).toEqual({
        transferable: true,
        deckSize: 36,
        teamMode: false,
        neighborsOnly: false,
        jokers: false,
        cheatMode: false,
        cheatPenalty: 'return',
      });
      expect(afterReset.turnTimerSec).toBe(30);
      expect(afterReset.isPublic).toBe(true);
      expect(room.getPublicSummary()).toMatchObject({
        code: 'CFG100',
        turnTimerSec: 30,
        gameConfig: afterReset.gameConfig,
      });
    } finally {
      room.dispose();
      registerMockPlugins();
    }
  });

  it('allows spectators to join smishno mid-game via joinActiveGame or host setRole, and rejects for unsupported games', () => {
    registerGamePlugin(smishnoPlugin);
    const s1 = createMockSocket('s1');
    const s2 = createMockSocket('s2');
    const s3 = createMockSocket('s3');
    const s4 = createMockSocket('s4');
    const s5 = createMockSocket('s5');

    const room = new RoomSession({
      code: 'SMJ100',
      gameId: 'smishno',
      turnTimerSec: 0,
      hostNickname: 'Хост',
      hostSocket: s1.socket,
      gameConfig: { mode: 'classic' },
    });

    try {
      const hostId = room.getHostId();
      const j2 = room.join({ socket: s2.socket, nickname: 'Гравець2' });
      const j3 = room.join({ socket: s3.socket, nickname: 'Гравець3' });
      if (!j2.ok || !j3.ok) throw new Error('Join failed');

      expect(room.getStateForParticipant(hostId).allowMidGameJoin).toBe(true);
      expect(room.startGame(hostId)).toEqual({ ok: true });

      const j4 = room.join({ socket: s4.socket, nickname: 'Новачок4' });
      const j5 = room.join({ socket: s5.socket, nickname: 'Новачок5' });
      if (!j4.ok || !j5.ok) throw new Error('Mid-game spectator join failed');
      expect(j4.state?.me.role).toBe('spectator');
      expect(j5.state?.me.role).toBe('spectator');

      // Spectator self-joins active game
      expect(room.joinActiveGame(j4.playerId)).toEqual({ ok: true });
      const stateFor4 = room.getStateForParticipant(j4.playerId);
      expect(stateFor4.me.role).toBe('player');
      expect((stateFor4.gameView as { myHand: unknown[] }).myHand).toHaveLength(5);

      // Host promotes another spectator mid-game
      expect(room.setRole(hostId, j5.playerId, 'player')).toEqual({ ok: true });
      const stateFor5 = room.getStateForParticipant(j5.playerId);
      expect(stateFor5.me.role).toBe('player');
      expect((stateFor5.gameView as { myHand: unknown[] }).myHand).toHaveLength(5);
    } finally {
      room.dispose();
      registerMockPlugins();
    }

    // Unsupported game rejects mid-game join
    const c1 = createMockSocket('c1');
    const c2 = createMockSocket('c2');
    const c3 = createMockSocket('c3');
    const checkersRoom = new RoomSession({
      code: 'CHK100',
      gameId: 'checkers',
      turnTimerSec: 0,
      hostNickname: 'Хост',
      hostSocket: c1.socket,
    });
    const cHostId = checkersRoom.getHostId();
    const cj2 = checkersRoom.join({ socket: c2.socket, nickname: 'Гість2' });
    if (!cj2.ok) throw new Error('Join failed');
    expect(checkersRoom.startGame(cHostId)).toEqual({ ok: true });
    const cj3 = checkersRoom.join({ socket: c3.socket, nickname: 'Глядач3' });
    if (!cj3.ok) throw new Error('Join failed');
    expect(checkersRoom.getStateForParticipant(cHostId).allowMidGameJoin).toBe(false);
    expect(checkersRoom.joinActiveGame(cj3.playerId)).toEqual({
      ok: false,
      code: 'CANNOT_ADD_PLAYER_MID_GAME',
      errorUk: 'У цій грі не можна приєднатися під час активної партії',
    });
    checkersRoom.dispose();
  });
});
