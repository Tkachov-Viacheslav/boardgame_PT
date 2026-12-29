import { describe, expect, it } from 'vitest';
import { getAvatarFrameById, isAvatarFrameUnlocked } from './avatar-frames';

describe('avatar frames', () => {
  it('always unlocks base frame and falls back to none for unknown id', () => {
    expect(isAvatarFrameUnlocked('none', [])).toBe(true);
    expect(getAvatarFrameById('unknown-frame').id).toBe('none');
  });

  it('unlocks frames based on corresponding achievement ids', () => {
    expect(isAvatarFrameUnlocked('olive', [])).toBe(false);
    expect(isAvatarFrameUnlocked('olive', ['first_win'])).toBe(true);
    expect(isAvatarFrameUnlocked('gold', ['tournament_champion'])).toBe(true);
    expect(isAvatarFrameUnlocked('legendary', ['streak_5'])).toBe(false);
    expect(isAvatarFrameUnlocked('legendary', ['streak_10'])).toBe(true);
  });
});
