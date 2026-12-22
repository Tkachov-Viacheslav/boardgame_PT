export const DEFAULT_KEEP_ALIVE_INTERVAL_MS = 10 * 60 * 1000;
export const MIN_KEEP_ALIVE_INTERVAL_MS = 60 * 1000;
export const DEFAULT_KEEP_ALIVE_TIMEOUT_MS = 10 * 1000;

export interface KeepAliveOptions {
  url: string;
  intervalMs?: number;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
  onError?: (message: string) => void;
}

export function resolveKeepAliveUrl(
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  const enabledFlag = env.KEEP_ALIVE_ENABLED?.trim().toLowerCase();
  if (enabledFlag === 'false' || enabledFlag === '0') {
    return null;
  }

  const rawUrl = (env.KEEP_ALIVE_URL ?? env.RENDER_EXTERNAL_URL)?.trim();
  if (!rawUrl) {
    return null;
  }

  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    parsed.pathname = cleanPath.endsWith('/health') ? cleanPath : `${cleanPath}/health`;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function parseKeepAliveIntervalMs(
  rawInterval?: string,
): number {
  if (!rawInterval) {
    return DEFAULT_KEEP_ALIVE_INTERVAL_MS;
  }
  const parsed = Number(rawInterval.trim());
  if (!Number.isFinite(parsed) || parsed < MIN_KEEP_ALIVE_INTERVAL_MS) {
    return DEFAULT_KEEP_ALIVE_INTERVAL_MS;
  }
  return Math.floor(parsed);
}

export class KeepAlivePinger {
  private readonly url: string;
  private readonly intervalMs: number;
  private readonly timeoutMs: number;
  private readonly fetchFn: typeof fetch;
  private readonly onError?: (message: string) => void;

  private timer: ReturnType<typeof setInterval> | null = null;
  private activeController: AbortController | null = null;
  private inFlight = false;
  private disposed = false;

  public constructor(options: KeepAliveOptions) {
    this.url = options.url;
    this.intervalMs = options.intervalMs ?? DEFAULT_KEEP_ALIVE_INTERVAL_MS;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_KEEP_ALIVE_TIMEOUT_MS;
    this.fetchFn = options.fetchFn ?? fetch;
    this.onError = options.onError;
  }

  public start(): void {
    if (this.disposed || this.timer !== null) {
      return;
    }
    this.timer = setInterval(() => {
      void this.pingOnce();
    }, this.intervalMs);
    this.timer.unref?.();
  }

  public async pingOnce(): Promise<boolean> {
    if (this.disposed || this.inFlight) {
      return false;
    }
    this.inFlight = true;
    const controller = new AbortController();
    this.activeController = controller;
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);
    timeoutId.unref?.();

    try {
      const response = await this.fetchFn(this.url, {
        method: 'GET',
        headers: { 'cache-control': 'no-cache' },
        signal: controller.signal,
      });
      if (!response.ok) {
        this.onError?.(`Keep-alive ping отримав HTTP ${response.status} від ${this.url}`);
        return false;
      }
      return true;
    } catch (err: unknown) {
      if (!this.disposed) {
        const msg = err instanceof Error ? err.message : String(err);
        this.onError?.(`Помилка keep-alive ping (${this.url}): ${msg}`);
      }
      return false;
    } finally {
      clearTimeout(timeoutId);
      if (this.activeController === controller) {
        this.activeController = null;
      }
      this.inFlight = false;
    }
  }

  public dispose(): void {
    this.disposed = true;
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.activeController?.abort();
    this.activeController = null;
  }
}

export function startKeepAliveFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): KeepAlivePinger | null {
  const url = resolveKeepAliveUrl(env);
  if (!url) {
    return null;
  }
  const intervalMs = parseKeepAliveIntervalMs(env.KEEP_ALIVE_INTERVAL_MS);
  const pinger = new KeepAlivePinger({
    url,
    intervalMs,
    onError: (message) => {
      process.stderr.write(`${JSON.stringify({ severity: 'WARNING', message })}\n`);
    },
  });
  pinger.start();
  process.stdout.write(
    `${JSON.stringify({
      severity: 'INFO',
      message: 'Keep-alive pinger enabled',
      url,
      intervalMs,
    })}\n`,
  );
  return pinger;
}
