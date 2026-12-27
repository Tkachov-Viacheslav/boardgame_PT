import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

interface RateBucket {
  count: number;
  resetAtMs: number;
}

const WINDOW_MS = 60_000;
const PUBLIC_MAX_REQUESTS = 180;
const ADMIN_MAX_REQUESTS = 120;
const MAX_BUCKETS = 5_000;

function resolveLimit(url: string): { scope: 'admin' | 'public'; max: number } | null {
  const path = url.split('?')[0] ?? url;
  if (path === '/health') {
    return null;
  }
  if (path.startsWith('/admin')) {
    return { scope: 'admin', max: ADMIN_MAX_REQUESTS };
  }
  return { scope: 'public', max: PUBLIC_MAX_REQUESTS };
}

function pruneExpiredBuckets(buckets: Map<string, RateBucket>, now: number): void {
  if (buckets.size < MAX_BUCKETS) {
    return;
  }
  for (const [key, bucket] of buckets.entries()) {
    if (bucket.resetAtMs <= now) {
      buckets.delete(key);
    }
  }
  if (buckets.size >= MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey !== undefined) {
      buckets.delete(oldestKey);
    }
  }
}

export function registerHttpRateLimit(fastify: FastifyInstance): void {
  const buckets = new Map<string, RateBucket>();

  fastify.addHook('onRequest', async (request: FastifyRequest, reply: FastifyReply) => {
    if (request.method === 'OPTIONS') {
      return;
    }
    const target = resolveLimit(request.url);
    if (!target) {
      return;
    }

    const now = Date.now();
    const key = `${target.scope}:${request.ip}`;
    const existing = buckets.get(key);
    if (!existing || existing.resetAtMs <= now) {
      pruneExpiredBuckets(buckets, now);
      buckets.set(key, { count: 1, resetAtMs: now + WINDOW_MS });
      return;
    }

    existing.count += 1;
    if (existing.count > target.max) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAtMs - now) / 1000));
      reply.header('Retry-After', String(retryAfterSec));
      return reply.code(429).send({
        error: 'Too Many Requests',
        errorUk: 'Забагато запитів. Спробуйте за хвилину.',
      });
    }
  });
}
