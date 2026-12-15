import { describe, expect, it } from 'vitest';
import { createServer, parseCorsOrigin } from '../server';

describe('parseCorsOrigin', () => {
  it('returns boolean values as-is', () => {
    expect(parseCorsOrigin(true)).toBe(true);
    expect(parseCorsOrigin(false)).toBe(false);
  });

  it('parses empty, wildcard, and boolean-like strings', () => {
    expect(parseCorsOrigin(undefined)).toBe(true);
    expect(parseCorsOrigin('')).toBe(true);
    expect(parseCorsOrigin('   ')).toBe(true);
    expect(parseCorsOrigin('*')).toBe(true);
    expect(parseCorsOrigin('true')).toBe(true);
    expect(parseCorsOrigin(' TRUE ')).toBe(true);
    expect(parseCorsOrigin('false')).toBe(false);
    expect(parseCorsOrigin(' False ')).toBe(false);
  });

  it('parses single and comma-separated origin lists', () => {
    expect(parseCorsOrigin('http://localhost:3000')).toBe('http://localhost:3000');
    expect(parseCorsOrigin('http://localhost:3000, http://localhost:3001')).toEqual([
      'http://localhost:3000',
      'http://localhost:3001',
    ]);
  });

  it('reflects request Origin instead of literal "true" when corsOrigin is "true"', async () => {
    const bundle = await createServer({ corsOrigin: 'true' });
    try {
      const res = await bundle.fastify.inject({
        method: 'GET',
        url: '/rooms/public',
        headers: { origin: 'http://localhost:3001' },
      });

      expect(res.statusCode).toBe(200);
      expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3001');
    } finally {
      await bundle.fastify.close();
    }
  });
});
