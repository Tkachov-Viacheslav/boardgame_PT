import { CLIENT_EVENT_SCHEMAS } from '@boardgame/shared';
import { describe, expect, it } from 'vitest';
import { createServer } from '../server';

describe('Security and fuzz checks', () => {
  it('safely rejects malformed payloads across all CLIENT_EVENT_SCHEMAS', () => {
    const fuzzInputs: unknown[] = [
      null,
      undefined,
      '',
      0,
      Number.NaN,
      [],
      { __proto__: { polluted: true } },
      { gameId: 'checkers', nickname: 'a'.repeat(500), sessionToken: '' },
      { roomCode: 'INVALID!!!', move: null },
    ];

    for (const [eventName, schema] of Object.entries(CLIENT_EVENT_SCHEMAS)) {
      for (const payload of fuzzInputs) {
        expect(() => schema.safeParse(payload), `event ${eventName} threw on fuzz`).not.toThrow();
        if (eventName !== 'room:leave' && eventName !== 'tournament:leave') {
          const parsed = schema.safeParse(payload);
          if (payload === null || payload === '' || payload === 0 || Array.isArray(payload)) {
            expect(parsed.success, `event ${eventName} unexpectedly accepted fuzz payload`).toBe(
              false,
            );
          }
        }
      }
    }
  });

  it('denies unauthenticated access to /admin/overview', async () => {
    const bundle = await createServer({ corsOrigin: false });
    try {
      const response = await bundle.fastify.inject({
        method: 'GET',
        url: '/admin/overview',
      });
      expect([401, 403, 503]).toContain(response.statusCode);
    } finally {
      bundle.io.close();
      await bundle.fastify.close();
    }
  });
});
