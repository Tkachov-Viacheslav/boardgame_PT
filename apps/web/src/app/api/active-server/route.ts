import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const HEALTH_TIMEOUT_MS = 3_500;
const PRIMARY_CACHE_TTL_MS = 30_000;
const FALLBACK_CACHE_TTL_MS = 60_000;

type ServerSource = 'primary' | 'fallback';

interface CachedResolution {
  url: string;
  source: ServerSource;
  expiresAtMs: number;
}

let cachedResolution: CachedResolution | null = null;

function normalizeUrl(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return trimmed.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

async function isServerHealthy(baseUrl: string): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);
  try {
    const res = await fetch(`${baseUrl}/health`, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function resolveWithFailover(
  primary: string,
  fallback: string,
): Promise<CachedResolution> {
  const now = Date.now();
  if (cachedResolution && cachedResolution.expiresAtMs > now) {
    return cachedResolution;
  }

  const primaryOk = await isServerHealthy(primary);
  const next: CachedResolution = primaryOk
    ? { url: primary, source: 'primary', expiresAtMs: now + PRIMARY_CACHE_TTL_MS }
    : { url: fallback, source: 'fallback', expiresAtMs: now + FALLBACK_CACHE_TTL_MS };

  cachedResolution = next;
  return next;
}

export async function GET(): Promise<NextResponse> {
  const primary = normalizeUrl(
    process.env.PRIMARY_SERVER_URL ?? process.env.NEXT_PUBLIC_SERVER_URL,
  );
  const fallback = normalizeUrl(
    process.env.FALLBACK_SERVER_URL ?? process.env.NEXT_PUBLIC_FALLBACK_SERVER_URL,
  );

  if (!primary && !fallback) {
    return NextResponse.json(
      { url: null, source: 'primary' as const },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }

  if (!primary || !fallback || primary === fallback) {
    return NextResponse.json(
      { url: primary ?? fallback, source: 'primary' as const },
      { headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=30' } },
    );
  }

  const result = await resolveWithFailover(primary, fallback);
  const maxAgeSec = result.source === 'primary' ? 30 : 60;

  return NextResponse.json(
    { url: result.url, source: result.source },
    {
      headers: {
        'Cache-Control': `public, s-maxage=${maxAgeSec}, stale-while-revalidate=30`,
      },
    },
  );
}
