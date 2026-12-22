import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_KEEP_ALIVE_INTERVAL_MS,
  KeepAlivePinger,
  parseKeepAliveIntervalMs,
  resolveKeepAliveUrl,
} from '../keep-alive';

describe('resolveKeepAliveUrl', () => {
  it('returns null when neither KEEP_ALIVE_URL nor RENDER_EXTERNAL_URL is set', () => {
    expect(resolveKeepAliveUrl({})).toBeNull();
  });

  it('uses RENDER_EXTERNAL_URL automatically and appends /health', () => {
    expect(
      resolveKeepAliveUrl({ RENDER_EXTERNAL_URL: 'https://boardgame-api.onrender.com' }),
    ).toBe('https://boardgame-api.onrender.com/health');
  });

  it('prefers KEEP_ALIVE_URL over RENDER_EXTERNAL_URL and avoids duplicating /health', () => {
    expect(
      resolveKeepAliveUrl({
        KEEP_ALIVE_URL: 'https://custom.onrender.com/health/',
        RENDER_EXTERNAL_URL: 'https://boardgame-api.onrender.com',
      }),
    ).toBe('https://custom.onrender.com/health');
  });

  it('returns null when KEEP_ALIVE_ENABLED is false or URL is invalid', () => {
    expect(
      resolveKeepAliveUrl({
        RENDER_EXTERNAL_URL: 'https://boardgame-api.onrender.com',
        KEEP_ALIVE_ENABLED: 'false',
      }),
    ).toBeNull();
    expect(
      resolveKeepAliveUrl({ KEEP_ALIVE_URL: 'ftp://example.com' }),
    ).toBeNull();
    expect(
      resolveKeepAliveUrl({ KEEP_ALIVE_URL: 'not-a-url' }),
    ).toBeNull();
  });
});

describe('parseKeepAliveIntervalMs', () => {
  it('returns default interval when unset or below minimum', () => {
    expect(parseKeepAliveIntervalMs(undefined)).toBe(DEFAULT_KEEP_ALIVE_INTERVAL_MS);
    expect(parseKeepAliveIntervalMs('1000')).toBe(DEFAULT_KEEP_ALIVE_INTERVAL_MS);
    expect(parseKeepAliveIntervalMs('abc')).toBe(DEFAULT_KEEP_ALIVE_INTERVAL_MS);
  });

  it('parses valid interval above minimum threshold', () => {
    expect(parseKeepAliveIntervalMs('480000')).toBe(480_000);
  });
});

describe('KeepAlivePinger', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('pings health endpoint on schedule and stops after dispose', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(new Response('ok', { status: 200 }));
    const pinger = new KeepAlivePinger({
      url: 'https://boardgame-api.onrender.com/health',
      intervalMs: 60_000,
      fetchFn,
    });

    pinger.start();
    expect(fetchFn).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledWith(
      'https://boardgame-api.onrender.com/health',
      expect.objectContaining({ method: 'GET' }),
    );

    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetchFn).toHaveBeenCalledTimes(2);

    pinger.dispose();
    await vi.advanceTimersByTimeAsync(180_000);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('reports non-ok responses and network errors without throwing', async () => {
    const onError = vi.fn();
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('fail', { status: 503 }))
      .mockRejectedValueOnce(new Error('network down'));

    const pinger = new KeepAlivePinger({
      url: 'https://boardgame-api.onrender.com/health',
      fetchFn,
      onError,
    });

    await expect(pinger.pingOnce()).resolves.toBe(false);
    await expect(pinger.pingOnce()).resolves.toBe(false);
    expect(onError).toHaveBeenCalledTimes(2);
    pinger.dispose();
  });

  it('skips overlapping pings while a request is still in flight', async () => {
    let resolveFetch: ((value: Response) => void) | undefined;
    const fetchFn = vi.fn<typeof fetch>(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );

    const pinger = new KeepAlivePinger({
      url: 'https://boardgame-api.onrender.com/health',
      fetchFn,
    });

    const first = pinger.pingOnce();
    const second = pinger.pingOnce();

    expect(fetchFn).toHaveBeenCalledTimes(1);
    await expect(second).resolves.toBe(false);

    resolveFetch?.(new Response('ok', { status: 200 }));
    await expect(first).resolves.toBe(true);
    pinger.dispose();
  });
});
