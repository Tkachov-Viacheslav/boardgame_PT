export const SERVER_URL =
  process.env.NEXT_PUBLIC_SERVER_URL ?? 'http://localhost:8080';

const ACTIVE_SERVER_TTL_MS = 60_000;
const ACTIVE_SERVER_FETCH_TIMEOUT_MS = 4_000;
const CODE_ROUTE_TIMEOUT_MS = 2_500;

type ActiveServerUrlListener = (normalizedUrl: string) => void;

const urlChangeListeners = new Set<ActiveServerUrlListener>();

let activeServerUrl: string | null = null;
let activeServerFetchedAtMs = 0;
let activeServerPromise: Promise<string> | null = null;

function defaultServerUrl(): string {
  if (process.env.NEXT_PUBLIC_SERVER_URL) {
    return process.env.NEXT_PUBLIC_SERVER_URL.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location.hostname) {
    return `${window.location.protocol}//${window.location.hostname}:8080`;
  }
  return 'http://localhost:8080';
}

export function isLocalDevWithoutExplicitServer(): boolean {
  if (process.env.NEXT_PUBLIC_SERVER_URL) return false;
  if (typeof window === 'undefined') return true;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1';
}

export function onActiveServerUrlChange(listener: ActiveServerUrlListener): () => void {
  urlChangeListeners.add(listener);
  return () => {
    urlChangeListeners.delete(listener);
  };
}

export function resolveServerUrl(): string {
  return activeServerUrl ?? defaultServerUrl();
}

function applyResolvedServerUrl(url: string): void {
  const normalized = url.replace(/\/+$/, '');
  activeServerUrl = normalized;
  activeServerFetchedAtMs = Date.now();
  urlChangeListeners.forEach((listener) => listener(normalized));
}

export async function resolveActiveServerUrl(force = false): Promise<string> {
  if (typeof window === 'undefined' || isLocalDevWithoutExplicitServer()) {
    return resolveServerUrl();
  }
  if (!force && activeServerUrl && Date.now() - activeServerFetchedAtMs < ACTIVE_SERVER_TTL_MS) {
    return activeServerUrl;
  }
  if (activeServerPromise) {
    return activeServerPromise;
  }

  activeServerPromise = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ACTIVE_SERVER_FETCH_TIMEOUT_MS);
    try {
      const res = await fetch('/api/active-server', { signal: controller.signal });
      if (res.ok) {
        const data = (await res.json()) as { url?: string | null };
        if (typeof data.url === 'string' && data.url.trim().length > 0) {
          applyResolvedServerUrl(data.url.trim());
          return activeServerUrl ?? defaultServerUrl();
        }
      }
    } catch {
      // Фолбек на стандартний URL при тимчасовому збої запиту
    } finally {
      clearTimeout(timer);
      activeServerPromise = null;
    }
    return resolveServerUrl();
  })();

  return activeServerPromise;
}

export async function resolveCodeRoute(code: string): Promise<'room' | 'tournament'> {
  try {
    const serverUrl = await resolveActiveServerUrl();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CODE_ROUTE_TIMEOUT_MS);
    try {
      const res = await fetch(`${serverUrl}/tournaments/${code}/status`, {
        signal: controller.signal,
      });
      if (res.ok) {
        const data = (await res.json()) as { exists?: boolean };
        if (data.exists) {
          return 'tournament';
        }
      }
    } finally {
      clearTimeout(timer);
    }
  } catch {
    // За замовчуванням відкриваємо як кімнату
  }
  return 'room';
}
