import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RoomStateView, TournamentStateView } from '@boardgame/shared';
import {
  buildGameResultSharePayload,
  buildTournamentResultSharePayload,
  shareResultWithImage,
  shareTextResult,
} from '@/lib/shareResult';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function createRoomState(overrides: Partial<RoomStateView> = {}): RoomStateView {
  return {
    code: 'AB12CD',
    gameId: 'chess',
    gameConfig: { variant: 'owl' },
    status: 'finished',
    isPublic: false,
    isPaused: false,
    hostId: 'p1',
    turnTimerSec: 60,
    participants: [
      {
        id: 'p1',
        nickname: 'Олена',
        avatarSeed: 'seed-1',
        role: 'player',
        isHost: true,
        isConnected: true,
        seatIndex: 0,
        wins: 2,
      },
      {
        id: 'p2',
        nickname: 'Богдан',
        avatarSeed: 'seed-2',
        role: 'player',
        isHost: false,
        isConnected: true,
        seatIndex: 1,
        wins: 1,
      },
    ],
    me: {
      id: 'p1',
      role: 'player',
      isHost: true,
    },
    timer: {
      enabled: false,
      durationMs: 0,
      remainingMs: 0,
      endsAtServerMs: null,
      paused: false,
      targetPlayerId: null,
      serverNowMs: 2_000,
    },
    drawOffer: null,
    rematchOffer: null,
    result: {
      status: 'win',
      winnerId: 'p1',
      reasonUk: 'Мат на 24-му ході',
    },
    gameView: null,
    ...overrides,
  };
}

function createTournamentState(
  overrides: Partial<TournamentStateView> = {},
): TournamentStateView {
  return {
    code: 'TR12AB',
    gameId: 'checkers',
    gameConfig: { giveaway: false },
    bestOf: 3,
    turnTimerSec: 60,
    status: 'finished',
    hostId: 'p1',
    serverNowMs: 2_000,
    championId: 'p1',
    participants: [
      {
        id: 'p1',
        nickname: 'Олена',
        avatarSeed: 's1',
        role: 'player',
        isHost: true,
        isConnected: true,
        seed: 1,
        eliminated: false,
      },
      {
        id: 'p2',
        nickname: 'Максим',
        avatarSeed: 's2',
        role: 'player',
        isHost: false,
        isConnected: true,
        seed: 2,
        eliminated: true,
      },
      {
        id: 's1',
        nickname: 'Гість',
        avatarSeed: 's3',
        role: 'spectator',
        isHost: false,
        isConnected: true,
        seed: null,
        eliminated: false,
      },
    ],
    rounds: [
      {
        roundIndex: 0,
        titleUk: 'Фінал',
        matches: [
          {
            id: 'm-final',
            roundIndex: 0,
            matchIndex: 0,
            playerAId: 'p1',
            playerBId: 'p2',
            scoreA: 2,
            scoreB: 1,
            gameNumber: 3,
            status: 'finished',
            winnerId: 'p1',
            winReasonUk: 'Перемога в серії',
            isBye: false,
            isForfeit: false,
            spectatorCount: 0,
            disconnectedPlayerId: null,
            disconnectDeadlineMs: null,
          },
        ],
      },
    ],
    me: {
      id: 'p1',
      role: 'player',
      isHost: true,
      activeMatchId: null,
      watchingMatchId: null,
    },
    activeMatchId: null,
    activeMatchRoom: null,
    ...overrides,
  };
}

describe('buildGameResultSharePayload', () => {
  it('formats win result with mode badge, reason, series score, and url', () => {
    const payload = buildGameResultSharePayload(
      createRoomState(),
      'https://pixeltable.space/room/AB12CD',
    );

    expect(payload.title).toBe('PIXEL TABLE SPACE — Шахи');
    expect(payload.url).toBe('https://pixeltable.space/room/AB12CD');
    expect(payload.text).toContain('🎲 PIXEL TABLE SPACE — Шахи (Совині 16×16)');
    expect(payload.text).toContain('🏆 Переміг Олена!');
    expect(payload.text).toContain('Мат на 24-му ході');
    expect(payload.text).toContain('📊 Серія: Олена 2 — Богдан 1');
  });

  it('formats draw result and omits series line when there are no wins yet', () => {
    const state = createRoomState({
      gameId: 'tictactoe',
      gameConfig: { variant: 'classic' },
      participants: [
        {
          id: 'p1',
          nickname: 'Олена',
          avatarSeed: 's1',
          role: 'player',
          isHost: true,
          isConnected: true,
          seatIndex: 0,
          wins: 0,
        },
        {
          id: 'p2',
          nickname: 'Богдан',
          avatarSeed: 's2',
          role: 'player',
          isHost: false,
          isConnected: true,
          seatIndex: 1,
          wins: 0,
        },
      ],
      result: { status: 'draw', reasonUk: 'Усі клітинки заповнено' },
    });

    const payload = buildGameResultSharePayload(state, '');
    expect(payload.text).toContain('🤝 Нічия!');
    expect(payload.text).toContain('Усі клітинки заповнено');
    expect(payload.text).not.toContain('📊 Серія:');
  });
});

describe('buildTournamentResultSharePayload', () => {
  it('formats champion, final match score, and player count', () => {
    const payload = buildTournamentResultSharePayload(
      createTournamentState(),
      'https://pixeltable.space/tournament/TR12AB',
    );

    expect(payload.title).toBe('PIXEL TABLE SPACE — Турнір «Шашки»');
    expect(payload.url).toBe('https://pixeltable.space/tournament/TR12AB');
    expect(payload.text).toContain('🏆 PIXEL TABLE SPACE — Турнір «Шашки» (До 2 перемог)');
    expect(payload.text).toContain('👑 Чемпіон — Олена!');
    expect(payload.text).toContain('⚔️ Фінал: Олена 2:1 Максим');
    expect(payload.text).toContain('👥 Учасників: 2');
  });

  it('handles tournament without champion gracefully', () => {
    const payload = buildTournamentResultSharePayload(
      createTournamentState({ championId: null, rounds: [] }),
      '',
    );

    expect(payload.text).toContain('🏁 Турнір завершено');
    expect(payload.text).not.toContain('⚔️ Фінал:');
  });
});

describe('shareTextResult', () => {
  it('uses Web Share API when available and handles user cancellation', async () => {
    const share = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(Object.assign(new Error('cancelled'), { name: 'AbortError' }));

    vi.stubGlobal('navigator', { share });

    const payload = {
      title: 'PIXEL TABLE SPACE — Шахи',
      text: '🏆 Переміг Олена!',
      url: 'https://pixeltable.space/room/AB12CD',
    };

    expect(await shareTextResult(payload)).toBe('shared');
    expect(share).toHaveBeenCalledWith(payload);

    expect(await shareTextResult(payload)).toBe('cancelled');
  });

  it('falls back to clipboard with formatted text and url', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('window', { isSecureContext: true });
    vi.stubGlobal('document', {});
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    const result = await shareTextResult({
      title: 'PIXEL TABLE SPACE — Шахи',
      text: '🏆 Переміг Олена!',
      url: 'https://pixeltable.space/room/AB12CD',
    });

    expect(result).toBe('copied');
    expect(writeText).toHaveBeenCalledWith(
      '🏆 Переміг Олена!\n🔗 https://pixeltable.space/room/AB12CD',
    );
  });
});

describe('shareResultWithImage', () => {
  const samplePayload = {
    title: 'PIXEL TABLE SPACE — Шахи',
    text: '🏆 Переміг Олена!',
    url: 'https://pixeltable.space/room/AB12CD',
  };

  it('shares PNG file via Web Share API when files sharing is supported', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const canShare = vi.fn().mockReturnValue(true);
    vi.stubGlobal('navigator', { share, canShare });

    const blob = new Blob(['png-bytes'], { type: 'image/png' });
    const outcome = await shareResultWithImage({
      payload: samplePayload,
      imageBlob: blob,
      fileName: 'result.png',
    });

    expect(outcome).toBe('shared');
    expect(canShare).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledTimes(1);
  });

  it('copies PNG image to clipboard via ClipboardItem on desktop', async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    class FakeClipboardItem {
      constructor(public readonly items: Record<string, Blob>) {}
    }
    vi.stubGlobal('window', { isSecureContext: true });
    vi.stubGlobal('ClipboardItem', FakeClipboardItem);
    vi.stubGlobal('navigator', { clipboard: { write } });

    const blob = new Blob(['png-bytes'], { type: 'image/png' });
    const outcome = await shareResultWithImage({
      payload: samplePayload,
      imageBlob: blob,
      fileName: 'result.png',
    });

    expect(outcome).toBe('copied_image');
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('downloads PNG file when neither Web Share nor ClipboardItem is available', async () => {
    const click = vi.fn();
    const link = { href: '', download: '', style: { display: '' }, click };
    const appendChild = vi.fn();
    const removeChild = vi.fn();
    const createObjectURL = vi.fn().mockReturnValue('blob:mock-png');
    const revokeObjectURL = vi.fn();

    vi.stubGlobal('window', {
      isSecureContext: false,
      setTimeout: (fn: () => void) => {
        fn();
        return 1;
      },
    });
    vi.stubGlobal('document', {
      createElement: () => link,
      body: { appendChild, removeChild },
    });
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });
    vi.stubGlobal('navigator', {});

    const blob = new Blob(['png-bytes'], { type: 'image/png' });
    const outcome = await shareResultWithImage({
      payload: samplePayload,
      imageBlob: blob,
      fileName: 'win.png',
    });

    expect(outcome).toBe('downloaded');
    expect(link.download).toBe('win.png');
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-png');
  });

  it('falls back to text copy when imageBlob is null', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('window', { isSecureContext: true });
    vi.stubGlobal('document', {});
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    const outcome = await shareResultWithImage({
      payload: samplePayload,
      imageBlob: null,
      fileName: 'win.png',
    });

    expect(outcome).toBe('copied');
    expect(writeText).toHaveBeenCalledTimes(1);
  });
});
