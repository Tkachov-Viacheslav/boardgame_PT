export interface PostHogMetricBucket {
  label: string;
  count: number;
}

export type PostHogErrorStatus = 'active' | 'resolved' | 'suppressed';
export type PostHogErrorFilter = 'active' | 'resolved' | 'all';
export type PostHogErrorEnvironment = 'local' | 'prod' | 'mixed' | 'unknown';

export interface PostHogErrorItem {
  id: string | null;
  type: string | null;
  message: string;
  status: PostHogErrorStatus;
  count: number;
  users: number;
  lastSeen: string;
  firstSeen: string | null;
  pathname: string | null;
  hosts: string[];
  environment: PostHogErrorEnvironment;
  posthogUrl: string | null;
}

export interface AdminTrafficStats {
  configured: boolean;
  range: '24h' | '7d' | '30d';
  pageviews: number;
  uniqueVisitors: number;
  returningVisitors: number;
  referrers: PostHogMetricBucket[];
  utmSources: PostHogMetricBucket[];
  topPages: PostHogMetricBucket[];
  countries: PostHogMetricBucket[];
  devices: PostHogMetricBucket[];
  browsers: PostHogMetricBucket[];
  osList: PostHogMetricBucket[];
  recentErrors: PostHogErrorItem[];
  errorUk?: string;
}

interface HogQLResponse {
  results?: unknown[][];
}

interface RawPostHogIssue {
  id?: unknown;
  name?: unknown;
  type?: unknown;
  description?: unknown;
  status?: unknown;
  first_seen?: unknown;
  last_seen?: unknown;
  occurrences?: unknown;
  users?: unknown;
  aggregations?: {
    occurrences?: unknown;
    users?: unknown;
  };
}

interface ErrorTrackingQueryResponse {
  results?: RawPostHogIssue[];
}

interface PostHogConfig {
  apiKey: string;
  projectId: string;
  host: string;
}

function getPostHogConfig(env: NodeJS.ProcessEnv = process.env): PostHogConfig | null {
  const apiKey = env.POSTHOG_PERSONAL_API_KEY?.trim();
  const projectId = env.POSTHOG_PROJECT_ID?.trim();
  if (!apiKey || !projectId) return null;
  const host = (env.POSTHOG_HOST?.trim() || 'https://eu.posthog.com').replace(/\/+$/, '');
  return { apiKey, projectId, host };
}

function getIntervalSql(range: '24h' | '7d' | '30d'): string {
  if (range === '24h') return 'INTERVAL 24 HOUR';
  if (range === '7d') return 'INTERVAL 7 DAY';
  return 'INTERVAL 30 DAY';
}

function getDateFrom(range: '24h' | '7d' | '30d'): string {
  if (range === '24h') return '-24h';
  if (range === '7d') return '-7d';
  return '-30d';
}

const POSTHOG_TIMEOUT_MS = 8_000;
const TRAFFIC_CACHE_TTL_MS = 45_000;
const trafficStatsCache = new Map<string, { expiresAtMs: number; value: AdminTrafficStats }>();

async function runPostHogQuery<T>(
  config: PostHogConfig,
  queryPayload: Record<string, unknown>,
): Promise<T> {
  const response = await fetch(
    `${config.host}/api/projects/${encodeURIComponent(config.projectId)}/query/`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({ query: queryPayload }),
      signal: AbortSignal.timeout(POSTHOG_TIMEOUT_MS),
    },
  );
  if (!response.ok) {
    throw new Error(`PostHog API error (${response.status})`);
  }
  return (await response.json()) as T;
}

async function runHogQL(config: PostHogConfig, query: string): Promise<unknown[][]> {
  const data = await runPostHogQuery<HogQLResponse>(config, { kind: 'HogQLQuery', query });
  return Array.isArray(data.results) ? data.results : [];
}

function toBuckets(rows: unknown[][], fallbackLabel: string): PostHogMetricBucket[] {
  return rows.map((row) => {
    const raw = row[0];
    const label =
      typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : fallbackLabel;
    return { label, count: Number(row[1] ?? 0) };
  });
}

function normalizeIssueStatus(raw: unknown): PostHogErrorStatus {
  if (raw === 'resolved' || raw === 'suppressed') return raw;
  return 'active';
}

function isLocalHost(host: string): boolean {
  const normalized = host.trim().toLowerCase();
  return (
    normalized.startsWith('localhost') ||
    normalized.startsWith('127.0.0.1') ||
    normalized.startsWith('0.0.0.0') ||
    normalized.startsWith('[::1]') ||
    normalized.endsWith('.local')
  );
}

function classifyEnvironment(hosts: string[]): PostHogErrorEnvironment {
  if (hosts.length === 0) return 'unknown';
  let hasLocal = false;
  let hasProd = false;
  for (const h of hosts) {
    if (isLocalHost(h)) hasLocal = true;
    else hasProd = true;
  }
  if (hasLocal && hasProd) return 'mixed';
  return hasLocal ? 'local' : 'prod';
}

function parseHostsArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim());
}

function mapRawIssue(
  item: RawPostHogIssue,
  config: PostHogConfig,
  metaMap: Map<string, { hosts: string[]; pathname: string | null }>,
): PostHogErrorItem {
  const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : null;
  const type =
    typeof item.name === 'string' && item.name.trim()
      ? item.name.trim()
      : typeof item.type === 'string' && item.type.trim()
        ? item.type.trim()
        : null;
  const desc =
    typeof item.description === 'string' && item.description.trim()
      ? item.description.trim()
      : null;
  const count = Number(item.aggregations?.occurrences ?? item.occurrences ?? 0);
  const users = Number(item.aggregations?.users ?? item.users ?? 0);
  const meta = id ? metaMap.get(id) : undefined;
  const hosts = meta?.hosts ?? [];

  return {
    id,
    type,
    message: desc ?? type ?? 'Невідома помилка',
    status: normalizeIssueStatus(item.status),
    count: Number.isFinite(count) ? count : 0,
    users: Number.isFinite(users) ? users : 0,
    lastSeen: typeof item.last_seen === 'string' ? item.last_seen : '',
    firstSeen: typeof item.first_seen === 'string' ? item.first_seen : null,
    pathname: meta?.pathname ?? null,
    hosts,
    environment: classifyEnvironment(hosts),
    posthogUrl: id
      ? `${config.host}/project/${encodeURIComponent(config.projectId)}/error_tracking/${encodeURIComponent(id)}`
      : null,
  };
}

async function fetchIssueMetaMap(
  config: PostHogConfig,
  interval: string,
): Promise<Map<string, { hosts: string[]; pathname: string | null }>> {
  const rows = await runHogQL(
    config,
    `SELECT
      properties.$exception_issue_id,
      groupUniqArray(5)(nullIf(toString(properties.$host), '')),
      any(nullIf(toString(properties.$pathname), ''))
    FROM events
    WHERE event = '$exception' AND timestamp >= now() - ${interval}
    GROUP BY properties.$exception_issue_id
    LIMIT 100`,
  ).catch(() => []);

  const map = new Map<string, { hosts: string[]; pathname: string | null }>();
  for (const row of rows) {
    const issueId = typeof row[0] === 'string' ? row[0].trim() : '';
    if (!issueId) continue;
    const hosts = parseHostsArray(row[1]);
    const pathname = typeof row[2] === 'string' && row[2].trim() ? row[2].trim() : null;
    map.set(issueId, { hosts, pathname });
  }
  return map;
}

async function fetchErrorTrackingIssues(
  config: PostHogConfig,
  range: '24h' | '7d' | '30d',
  errorStatus: PostHogErrorFilter,
): Promise<PostHogErrorItem[]> {
  const interval = getIntervalSql(range);
  try {
    const payload: Record<string, unknown> = {
      kind: 'ErrorTrackingQuery',
      dateRange: { date_from: getDateFrom(range), date_to: null },
      orderBy: 'last_seen',
      volumeResolution: 0,
      limit: 20,
    };
    if (errorStatus !== 'all') {
      payload.status = errorStatus;
    }
    const [data, metaMap] = await Promise.all([
      runPostHogQuery<ErrorTrackingQueryResponse>(config, payload),
      fetchIssueMetaMap(config, interval),
    ]);
    if (Array.isArray(data.results)) {
      return data.results.map((item) => mapRawIssue(item, config, metaMap));
    }
  } catch {
    // Fallback to HogQL if ErrorTrackingQuery is unavailable for this key/project.
  }

  const rows = await runHogQL(
    config,
    `SELECT
      nullIf(JSONExtractString(properties.$exception_list, 1, 'type'), '') AS ex_type,
      coalesce(
        nullIf(JSONExtractString(properties.$exception_list, 1, 'value'), ''),
        nullIf(properties.$exception_message, ''),
        nullIf(properties.$exception_type, ''),
        'Невідома помилка'
      ) AS msg,
      count() AS c,
      count(DISTINCT distinct_id) AS u,
      max(timestamp) AS last_ts,
      min(timestamp) AS first_ts,
      any(properties.$pathname) AS path,
      groupUniqArray(5)(nullIf(toString(properties.$host), '')) AS hosts
    FROM events
    WHERE event = '$exception' AND timestamp >= now() - ${interval}
    GROUP BY ex_type, msg
    ORDER BY last_ts DESC
    LIMIT 15`,
  ).catch(() => []);

  return rows.map((row) => {
    const hosts = parseHostsArray(row[7]);
    return {
      id: null,
      type: typeof row[0] === 'string' && row[0].trim() ? row[0].trim() : null,
      message: typeof row[1] === 'string' && row[1].trim() ? row[1].trim() : 'Невідома помилка',
      status: 'active' as const,
      count: Number(row[2] ?? 0),
      users: Number(row[3] ?? 0),
      lastSeen: typeof row[4] === 'string' ? row[4] : '',
      firstSeen: typeof row[5] === 'string' ? row[5] : null,
      pathname: typeof row[6] === 'string' && row[6].trim() ? row[6].trim() : null,
      hosts,
      environment: classifyEnvironment(hosts),
      posthogUrl: null,
    };
  });
}

export async function updatePostHogIssueStatus(
  issueId: string,
  status: PostHogErrorStatus,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ ok: true; status: PostHogErrorStatus } | { ok: false; statusCode: number; errorUk: string }> {
  const config = getPostHogConfig(env);
  if (!config) {
    return { ok: false, statusCode: 400, errorUk: 'PostHog не налаштовано на сервері' };
  }
  const url = `${config.host}/api/projects/${encodeURIComponent(config.projectId)}/error_tracking/issues/${encodeURIComponent(issueId)}/`;
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({ status }),
      signal: AbortSignal.timeout(POSTHOG_TIMEOUT_MS),
    });
  } catch (err) {
    return {
      ok: false,
      statusCode: 502,
      errorUk:
        err instanceof Error && err.name === 'TimeoutError'
          ? 'Перевищено час очікування відповіді PostHog'
          : 'Не вдалося звернутися до PostHog API',
    };
  }

  if (response.status === 403) {
    return {
      ok: false,
      statusCode: 403,
      errorUk: 'Ключу PostHog бракує права error_tracking:write для зміни статусу помилки',
    };
  }
  if (!response.ok) {
    return {
      ok: false,
      statusCode: response.status,
      errorUk: `PostHog повернув помилку (${response.status})`,
    };
  }
  trafficStatsCache.clear();
  return { ok: true, status };
}

export async function fetchPostHogTrafficStats(
  range: '24h' | '7d' | '30d',
  env: NodeJS.ProcessEnv = process.env,
  errorStatus: PostHogErrorFilter = 'active',
): Promise<AdminTrafficStats> {
  const config = getPostHogConfig(env);
  if (!config) {
    return {
      configured: false,
      range,
      pageviews: 0,
      uniqueVisitors: 0,
      returningVisitors: 0,
      referrers: [],
      utmSources: [],
      topPages: [],
      countries: [],
      devices: [],
      browsers: [],
      osList: [],
      recentErrors: [],
    };
  }

  const cacheKey = `${config.projectId}:${range}:${errorStatus}`;
  const cached = trafficStatsCache.get(cacheKey);
  if (cached && cached.expiresAtMs > Date.now()) {
    return cached.value;
  }

  const interval = getIntervalSql(range);
  try {
    const [
      totalsRows,
      returningRows,
      refRows,
      utmRows,
      pageRows,
      countryRows,
      deviceRows,
      browserRows,
      osRows,
      recentErrors,
    ] = await Promise.all([
      runHogQL(
        config,
        `SELECT count(), count(DISTINCT distinct_id) FROM events WHERE event = '$pageview' AND timestamp >= now() - ${interval}`,
      ),
      runHogQL(
        config,
        `SELECT count() FROM (SELECT distinct_id FROM events WHERE event = '$pageview' AND timestamp >= now() - ${interval} GROUP BY distinct_id HAVING count(DISTINCT toDate(timestamp)) >= 2)`,
      ),
      runHogQL(
        config,
        `SELECT properties.$referring_domain, count() AS c FROM events WHERE event = '$pageview' AND timestamp >= now() - ${interval} GROUP BY properties.$referring_domain ORDER BY c DESC LIMIT 10`,
      ),
      runHogQL(
        config,
        `SELECT properties.utm_source, count() AS c FROM events WHERE event = '$pageview' AND timestamp >= now() - ${interval} AND properties.utm_source IS NOT NULL AND properties.utm_source != '' GROUP BY properties.utm_source ORDER BY c DESC LIMIT 10`,
      ),
      runHogQL(
        config,
        `SELECT properties.$pathname, count() AS c FROM events WHERE event = '$pageview' AND timestamp >= now() - ${interval} GROUP BY properties.$pathname ORDER BY c DESC LIMIT 10`,
      ),
      runHogQL(
        config,
        `SELECT properties.$geoip_country_name, count() AS c FROM events WHERE event = '$pageview' AND timestamp >= now() - ${interval} GROUP BY properties.$geoip_country_name ORDER BY c DESC LIMIT 10`,
      ),
      runHogQL(
        config,
        `SELECT properties.$device_type, count() AS c FROM events WHERE event = '$pageview' AND timestamp >= now() - ${interval} GROUP BY properties.$device_type ORDER BY c DESC LIMIT 6`,
      ),
      runHogQL(
        config,
        `SELECT properties.$browser, count() AS c FROM events WHERE event = '$pageview' AND timestamp >= now() - ${interval} GROUP BY properties.$browser ORDER BY c DESC LIMIT 6`,
      ),
      runHogQL(
        config,
        `SELECT properties.$os, count() AS c FROM events WHERE event = '$pageview' AND timestamp >= now() - ${interval} GROUP BY properties.$os ORDER BY c DESC LIMIT 6`,
      ),
      fetchErrorTrackingIssues(config, range, errorStatus),
    ]);

    const totals = totalsRows[0] ?? [0, 0];
    const result: AdminTrafficStats = {
      configured: true,
      range,
      pageviews: Number(totals[0] ?? 0),
      uniqueVisitors: Number(totals[1] ?? 0),
      returningVisitors: Number(returningRows[0]?.[0] ?? 0),
      referrers: toBuckets(refRows, 'Прямий перехід'),
      utmSources: toBuckets(utmRows, '—'),
      topPages: toBuckets(pageRows, '/'),
      countries: toBuckets(countryRows, 'Невідомо'),
      devices: toBuckets(deviceRows, 'Невідомо'),
      browsers: toBuckets(browserRows, 'Невідомо'),
      osList: toBuckets(osRows, 'Невідомо'),
      recentErrors,
    };
    trafficStatsCache.set(cacheKey, { expiresAtMs: Date.now() + TRAFFIC_CACHE_TTL_MS, value: result });
    return result;
  } catch (err: unknown) {
    return {
      configured: true,
      range,
      pageviews: 0,
      uniqueVisitors: 0,
      returningVisitors: 0,
      referrers: [],
      utmSources: [],
      topPages: [],
      countries: [],
      devices: [],
      browsers: [],
      osList: [],
      recentErrors: [],
      errorUk: err instanceof Error ? err.message : 'Помилка запиту до PostHog',
    };
  }
}
