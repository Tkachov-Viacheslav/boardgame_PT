import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  EmptySessionTimers,
  SessionAvailabilityPolicy,
  generateUniqueSessionCode,
} from '../session-manager-utils';

describe('session-manager-utils', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('generates 6-char codes not present in existingCodes', () => {
    const existing = new Set<string>();
    for (let i = 0; i < 20; i += 1) {
      const code = generateUniqueSessionCode(existing, 'Не вдалося згенерувати код');
      expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
      expect(existing.has(code)).toBe(false);
      existing.add(code);
    }
  });

  it('enforces maintenanceMode and disabledGames via SessionAvailabilityPolicy', () => {
    const policy = new SessionAvailabilityPolicy();
    expect(policy.checkCreationAllowed('chess', 'Технічні роботи')).toBeNull();

    policy.setGameDisabled('chess', true);
    expect(policy.getDisabledGames()).toEqual(['chess']);
    expect(policy.checkCreationAllowed('chess', 'Технічні роботи')).toMatchObject({
      ok: false,
      code: 'GAME_DISABLED',
    });
    expect(policy.checkCreationAllowed('checkers', 'Технічні роботи')).toBeNull();

    policy.setMaintenanceMode(true);
    expect(policy.isMaintenanceMode()).toBe(true);
    expect(policy.checkCreationAllowed('checkers', 'Технічні роботи')).toEqual({
      ok: false,
      code: 'MAINTENANCE_MODE',
      errorUk: 'Технічні роботи',
    });

    policy.setGameDisabled('chess', false);
    expect(policy.getDisabledGames()).toEqual([]);
  });

  it('disposes and removes empty sessions after TTL and cancels timer when someone reconnects', () => {
    let connected = 0;
    const dispose = vi.fn();
    const session = {
      code: 'ABC123',
      getConnectedCount: () => connected,
      dispose,
    };
    const sessions = new Map([[session.code, session]]);
    const onExpired = vi.fn();
    const timers = new EmptySessionTimers(5_000, sessions, onExpired);

    timers.sync(session);
    connected = 1;
    timers.sync(session);
    vi.advanceTimersByTime(6_000);
    expect(dispose).not.toHaveBeenCalled();
    expect(sessions.has('ABC123')).toBe(true);

    connected = 0;
    timers.sync(session);
    vi.advanceTimersByTime(5_000);
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(onExpired).toHaveBeenCalledWith(session);
    expect(sessions.has('ABC123')).toBe(false);
  });
});
