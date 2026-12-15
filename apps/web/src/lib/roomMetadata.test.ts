import { describe, expect, it, vi } from 'vitest';
import {
  buildRoomMetadata,
  buildTournamentMetadata,
  getMetadataServerUrls,
} from '@/lib/roomMetadata';
import { GAME_ICON_SRC } from '@/lib/gameCatalog';

describe('getMetadataServerUrls', () => {
  it('повертає primary та fallback без дублікатів і слешів у кінці', () => {
    const urls = getMetadataServerUrls({
      NODE_ENV: 'production',
      PRIMARY_SERVER_URL: 'https://primary.example.com/',
      FALLBACK_SERVER_URL: 'https://fallback.example.com///',
    });
    expect(urls).toEqual(['https://primary.example.com', 'https://fallback.example.com']);
  });

  it('повертає localhost:8080, якщо змінні середовища не задані', () => {
    expect(getMetadataServerUrls({ NODE_ENV: 'test' })).toEqual(['http://localhost:8080']);
  });
});

describe('buildRoomMetadata', () => {
  it('підставляє назву й картинку гри для активної кімнати', async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ exists: true, code: 'ABC123', gameId: 'chess' }), {
        status: 200,
      }),
    );

    const metadata = await buildRoomMetadata('abc123', mockFetch, {
      NODE_ENV: 'test',
      NEXT_PUBLIC_SERVER_URL: 'https://api.example.com',
    });

    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.example.com/rooms/ABC123/status',
      expect.objectContaining({ method: 'GET', cache: 'no-store' }),
    );
    expect(metadata.title).toBe('Шахи — Кімната ABC123 | PIXEL TABLE SPACE');
    expect(metadata.openGraph?.images).toEqual([
      {
        url: GAME_ICON_SRC.chess,
        width: 1024,
        height: 1024,
        alt: 'Шахи',
      },
    ]);
    expect(metadata.twitter?.images).toEqual([GAME_ICON_SRC.chess]);
  });

  it('переходить на fallback-сервер, якщо primary недоступний', async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ exists: true, code: 'XYZ789', gameId: 'durak' }), {
          status: 200,
        }),
      );

    const metadata = await buildRoomMetadata('XYZ789', mockFetch, {
      NODE_ENV: 'test',
      PRIMARY_SERVER_URL: 'https://primary.example.com',
      FALLBACK_SERVER_URL: 'https://fallback.example.com',
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(metadata.openGraph?.images).toEqual([
      {
        url: GAME_ICON_SRC.durak,
        width: 1024,
        height: 1024,
        alt: 'Дурень',
      },
    ]);
  });

  it('залишає стандартні OpenGraph-метадані, якщо кімната не знайдена', async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ exists: false }), { status: 200 }),
    );

    const metadata = await buildRoomMetadata('ABC123', mockFetch, {
      NODE_ENV: 'test',
      NEXT_PUBLIC_SERVER_URL: 'https://api.example.com',
    });

    expect(metadata.title).toBe('Кімната ABC123 | PIXEL TABLE SPACE');
    expect(metadata.openGraph).toBeUndefined();
    expect(metadata.twitter).toBeUndefined();
  });

  it('не робить мережевий запит для некоректного коду кімнати', async () => {
    const mockFetch = vi.fn<typeof fetch>();

    const metadata = await buildRoomMetadata('../bad', mockFetch);

    expect(mockFetch).not.toHaveBeenCalled();
    expect(metadata.title).toBe('Кімната | PIXEL TABLE SPACE');
  });
});

describe('buildTournamentMetadata', () => {
  it('підставляє назву й картинку гри для активного турніру', async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ exists: true, code: 'TRN123', gameId: 'backgammon' }), {
        status: 200,
      }),
    );

    const metadata = await buildTournamentMetadata('trn123', mockFetch, {
      NODE_ENV: 'test',
      NEXT_PUBLIC_SERVER_URL: 'https://api.example.com',
    });

    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.example.com/tournaments/TRN123/status',
      expect.objectContaining({ method: 'GET', cache: 'no-store' }),
    );
    expect(metadata.title).toBe('Турнір: Нарди (TRN123) | PIXEL TABLE SPACE');
    expect(metadata.openGraph?.images).toEqual([
      {
        url: GAME_ICON_SRC.backgammon,
        width: 1024,
        height: 1024,
        alt: 'Нарди',
      },
    ]);
  });
});
