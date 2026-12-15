import { afterEach, describe, expect, it, vi } from 'vitest';
import { canUseNativeShare, copyTextToClipboard, shareRoomInvite } from '@/lib/clipboard';
import {
  IMAGE_QUALITY_STORAGE_KEY,
  detectNetworkQuality,
  getImageQualityPreset,
  resolveImageQuality,
  setImageQualityPreset,
  subscribeImageQuality,
  subscribeNetworkChange,
} from '@/lib/imageQuality';
import {
  isLocalDevWithoutExplicitServer,
  onActiveServerUrlChange,
  resolveActiveServerUrl,
  resolveCodeRoute,
  resolveServerUrl,
} from '@/lib/serverUrl';
import {
  clearStoredLastRoomCode,
  consumeCreatedRoomHandoff,
  getStoredLastRoomCode,
  getStoredNickname,
  getStoredSessionToken,
  saveCreatedRoomHandoff,
  setStoredLastRoomCode,
  setStoredNickname,
  setStoredSessionToken,
} from '@/lib/session';
import {
  getCurrentAuthToken,
  getSupabaseBrowserClient,
  isSupabaseConfigured,
  setCurrentAuthToken,
} from '@/lib/supabaseClient';
import {
  THEME_STORAGE_KEY,
  applyThemeToDocument,
  getThemePreference,
  resolveTheme,
  setThemePreference,
  subscribeSystemThemeChange,
  subscribeTheme,
} from '@/lib/theme';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete process.env.NEXT_PUBLIC_SERVER_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  setCurrentAuthToken(null);
});

describe('session helpers', () => {
  it('handles SSR, localStorage persistence, validation, and room handoff TTL', () => {
    expect(getStoredSessionToken()).toBeNull();
    expect(getStoredNickname()).toBe('');
    expect(getStoredLastRoomCode()).toBeNull();

    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage });

    setStoredSessionToken('  tok-123  ');
    expect(getStoredSessionToken()).toBe('tok-123');
    setStoredSessionToken('   ');
    expect(getStoredSessionToken()).toBe('tok-123');

    setStoredNickname('  Олена  ');
    expect(getStoredNickname()).toBe('Олена');

    setStoredLastRoomCode('invalid');
    expect(getStoredLastRoomCode()).toBeNull();
    setStoredLastRoomCode(' ab12cd ');
    expect(getStoredLastRoomCode()).toBe('AB12CD');
    clearStoredLastRoomCode();
    expect(getStoredLastRoomCode()).toBeNull();

    // Handoff matching & single-consume
    expect(consumeCreatedRoomHandoff('AB12CD', 'sock-1')).toBeNull();
    saveCreatedRoomHandoff({
      code: 'AB12CD',
      socketId: 'sock-1',
      state: { code: 'AB12CD' } as never,
      createdAtMs: Date.now(),
    });
    expect(consumeCreatedRoomHandoff('WRONG1', 'sock-1')).toBeNull();
    expect(consumeCreatedRoomHandoff('ab12cd', 'sock-1')).toEqual({ code: 'AB12CD' });
    expect(consumeCreatedRoomHandoff('ab12cd', 'sock-1')).toBeNull();
  });
});

describe('clipboard & share helpers', () => {
  it('supports navigator.clipboard, textarea fallback, and navigator.share outcomes', async () => {
    expect(await copyTextToClipboard('hello')).toBe(false);
    expect(canUseNativeShare()).toBe(false);

    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('window', { isSecureContext: true });
    vi.stubGlobal('document', {});
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    expect(await copyTextToClipboard('ABC123')).toBe(true);
    expect(writeText).toHaveBeenCalledWith('ABC123');

    // Share API success & AbortError cancel
    const share = vi.fn().mockResolvedValueOnce(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText }, share });
    expect(canUseNativeShare()).toBe(true);
    expect(await shareRoomInvite({ title: 'T', text: 'X', url: 'https://a.b' })).toBe('shared');

    const abortErr = new Error('Cancelled');
    abortErr.name = 'AbortError';
    share.mockRejectedValueOnce(abortErr);
    expect(await shareRoomInvite({ title: 'T', text: 'X', url: 'https://a.b' })).toBe('cancelled');

    // Non-abort share error falls back to clipboard
    share.mockRejectedValueOnce(new Error('Not allowed'));
    expect(await shareRoomInvite({ title: 'T', text: 'X', url: 'https://a.b' })).toBe('copied');

    // Clipboard failure falls back to textarea + execCommand
    writeText.mockRejectedValueOnce(new Error('Denied'));
    const textarea = {
      value: '',
      readOnly: false,
      style: {} as Record<string, string>,
      setAttribute: vi.fn(),
      focus: vi.fn(),
      select: vi.fn(),
      setSelectionRange: vi.fn(),
    };
    vi.stubGlobal('document', {
      createElement: vi.fn(() => textarea),
      body: { appendChild: vi.fn(), removeChild: vi.fn() },
      execCommand: vi.fn(() => true),
    });
    expect(await copyTextToClipboard('FALLBACK')).toBe(true);
  });
});

describe('imageQuality & theme helpers', () => {
  it('resolves image quality from localStorage and NetworkInformation', () => {
    expect(getImageQualityPreset()).toBe('auto');
    expect(resolveImageQuality('low')).toBe('low');

    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage });
    const listener = vi.fn();
    const unsub = subscribeImageQuality(listener);
    setImageQualityPreset('high');
    expect(localStorage.getItem(IMAGE_QUALITY_STORAGE_KEY)).toBe('high');
    expect(listener).toHaveBeenCalledWith('high');
    unsub();

    const addEventListener = vi.fn();
    const removeEventListener = vi.fn();
    vi.stubGlobal('navigator', {
      connection: { saveData: true, effectiveType: '4g', addEventListener, removeEventListener },
    });
    expect(detectNetworkQuality()).toBe('low');
    expect(resolveImageQuality('auto')).toBe('low');

    const unsubNet = subscribeNetworkChange(() => {});
    expect(addEventListener).toHaveBeenCalled();
    unsubNet();
    expect(removeEventListener).toHaveBeenCalled();

    vi.stubGlobal('navigator', { connection: { effectiveType: '3g' } });
    expect(detectNetworkQuality()).toBe('medium');
    vi.stubGlobal('navigator', { connection: { effectiveType: '4g' } });
    expect(detectNetworkQuality()).toBe('high');
  });

  it('resolves, persists, applies, and subscribes to theme changes', () => {
    expect(getThemePreference()).toBe('system');
    expect(resolveTheme('dark')).toBe('dark');
    expect(resolveTheme('system')).toBe('light');

    const localStorage = createMemoryStorage();
    const storageHandlers: Array<(e: StorageEvent) => void> = [];
    const mqHandlers: Array<() => void> = [];
    vi.stubGlobal('window', {
      localStorage,
      matchMedia: vi.fn(() => ({
        matches: true,
        addEventListener: (_: string, fn: () => void) => mqHandlers.push(fn),
        removeEventListener: vi.fn(),
      })),
      addEventListener: (_: string, fn: (e: StorageEvent) => void) => storageHandlers.push(fn),
      removeEventListener: vi.fn(),
    });
    const meta = { name: '', content: '' };
    const toggle = vi.fn();
    vi.stubGlobal('document', {
      documentElement: { classList: { toggle }, style: { colorScheme: '' } },
      querySelectorAll: vi.fn(() => []),
      createElement: vi.fn(() => meta),
      head: { appendChild: vi.fn() },
    });

    expect(resolveTheme('system')).toBe('dark');
    const themeListener = vi.fn();
    const unsubTheme = subscribeTheme(themeListener);
    setThemePreference('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(toggle).toHaveBeenCalledWith('dark', true);
    expect(themeListener).toHaveBeenCalledWith('dark');

    // Cross-tab storage event
    storageHandlers[0]?.({ key: THEME_STORAGE_KEY, newValue: 'light' } as StorageEvent);
    expect(themeListener).toHaveBeenCalledWith('light');
    unsubTheme();

    const unsubSys = subscribeSystemThemeChange(() => {});
    expect(mqHandlers).toHaveLength(1);
    unsubSys();

    // Update existing meta tag branch
    vi.stubGlobal('document', {
      documentElement: { classList: { toggle }, style: { colorScheme: '' } },
      querySelectorAll: vi.fn(() => [meta]),
    });
    applyThemeToDocument('light');
    expect(meta.content).toBe('#F6F1E7');
  });
});

describe('serverUrl & supabaseClient helpers', () => {
  it('resolves server URLs, active server API, and tournament vs room code routes', async () => {
    expect(isLocalDevWithoutExplicitServer()).toBe(true);
    expect(resolveServerUrl()).toBe('http://localhost:8080');

    process.env.NEXT_PUBLIC_SERVER_URL = 'https://primary.example.com/';
    vi.stubGlobal('window', { location: { protocol: 'https:', hostname: 'app.example.com' } });
    const urlListener = vi.fn();
    const unsub = onActiveServerUrlChange(urlListener);

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ url: 'https://active.example.com/' }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ exists: true }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ exists: false }),
        }),
    );

    const active = await resolveActiveServerUrl(true);
    expect(active).toBe('https://active.example.com');
    expect(urlListener).toHaveBeenCalledWith('https://active.example.com');
    unsub();

    expect(await resolveCodeRoute('TRN123')).toBe('tournament');
    expect(await resolveCodeRoute('RM1234')).toBe('room');
  });

  it('tracks supabase config and current auth token cleanly', () => {
    expect(isSupabaseConfigured()).toBe(false);
    expect(getSupabaseBrowserClient()).toBeNull();

    setCurrentAuthToken('  jwt-abc  ');
    expect(getCurrentAuthToken()).toBe('jwt-abc');
    setCurrentAuthToken('   ');
    expect(getCurrentAuthToken()).toBeNull();

    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://proj.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
    expect(isSupabaseConfigured()).toBe(true);
    // Still null on SSR (window undefined)
    expect(getSupabaseBrowserClient()).toBeNull();
  });
});
