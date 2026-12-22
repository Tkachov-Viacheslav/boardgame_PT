import { describe, expect, it } from 'vitest';
import { AdminErrorLog } from '../admin-error-log';

describe('AdminErrorLog', () => {
  it('records errors and deduplicates identical entries within window', () => {
    const log = new AdminErrorLog(10);
    log.record('http', new Error('DB timeout'), 'GET /admin/stats');
    log.record('http', new Error('DB timeout'), 'GET /admin/stats');
    log.record('socket', 'Bad handshake', 'code=1');

    const list = log.list();
    expect(list).toHaveLength(2);
    expect(list[0]?.source).toBe('socket');
    expect(list[0]?.count).toBe(1);
    expect(list[1]?.message).toBe('DB timeout');
    expect(list[1]?.count).toBe(2);
    expect(list[1]?.context).toBe('GET /admin/stats');
    expect(list[1]?.stack).toContain('DB timeout');
  });

  it('respects maxErrors ring buffer size and clear()', () => {
    const log = new AdminErrorLog(2);
    log.record('http', 'err-1');
    log.record('http', 'err-2');
    log.record('http', 'err-3');

    expect(log.list().map((e) => e.message)).toEqual(['err-3', 'err-2']);

    log.clear();
    expect(log.list()).toEqual([]);
  });
});
