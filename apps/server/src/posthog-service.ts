export interface PostHogMetricBucket {
  label: string;
  count: number;
}

export interface PostHogErrorItem {
  message: string;
  count: number;
  lastSeen: string;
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

function getIntervalSql(range: '24h' | '7d' | '30d'): string {
  if (range === '24h') return 'INTERVAL 24 HOUR';
  if (range === '7d') return 'INTERVAL 7 DAY';
  return 'INTERVAL 30 DAY';
}

async function runHogQL(
  host: string,
  projectId: string,
  apiKey: string,
  query: string,
): Promise<unknown[][]> {
  const response = await fetch(`${host}/api/projects/${encodeURIComponent(projectId)}/query/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      query: { kind: 'HogQLQuery', query },
    }),
  });
  if (!response.ok) {
    throw new Error(`PostHog API error (${response.status})`);
  }
  const data = (await response.json()) as HogQLResponse;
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

export async function fetchPostHogTrafficStats(
  range: '24h' | '7d' | '30d',
  env: NodeJS.ProcessEnv = process.env,
): Promise<AdminTrafficStats> {
  const apiKey = env.POSTHOG_PERSONAL_API_KEY?.trim();
  const projectId = env.POSTHOG_PROJECT_ID?.trim();
  const host = (env.POSTHOG_HOST?.trim() || 'https://eu.posthog.com').replace(/\/+$/, '');

  if (!apiKey || !projectId) {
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
      errorRows,
    ] = await Promise.all([
      runHogQL(
        host,
        projectId,
        apiKey,
        `SELECT count(), count(DISTINCT distinct_id) FROM events WHERE event = '$pageview' AND timestamp >= now() - ${interval}`,
      ),
      runHogQL(
        host,
        projectId,
        apiKey,
        `SELECT count() FROM (SELECT distinct_id FROM events WHERE event = '$pageview' AND timestamp >= now() - ${interval} GROUP BY distinct_id HAVING count(DISTINCT toDate(timestamp)) >= 2)`,
      ),
      runHogQL(
        host,
        projectId,
        apiKey,
        `SELECT properties.$referring_domain, count() AS c FROM events WHERE event = '$pageview' AND timestamp >= now() - ${interval} GROUP BY properties.$referring_domain ORDER BY c DESC LIMIT 10`,
      ),
      runHogQL(
        host,
        projectId,
        apiKey,
        `SELECT properties.utm_source, count() AS c FROM events WHERE event = '$pageview' AND timestamp >= now() - ${interval} AND properties.utm_source IS NOT NULL AND properties.utm_source != '' GROUP BY properties.utm_source ORDER BY c DESC LIMIT 10`,
      ),
      runHogQL(
        host,
        projectId,
        apiKey,
        `SELECT properties.$pathname, count() AS c FROM events WHERE event = '$pageview' AND timestamp >= now() - ${interval} GROUP BY properties.$pathname ORDER BY c DESC LIMIT 10`,
      ),
      runHogQL(
        host,
        projectId,
        apiKey,
        `SELECT properties.$geoip_country_name, count() AS c FROM events WHERE event = '$pageview' AND timestamp >= now() - ${interval} GROUP BY properties.$geoip_country_name ORDER BY c DESC LIMIT 10`,
      ),
      runHogQL(
        host,
        projectId,
        apiKey,
        `SELECT properties.$device_type, count() AS c FROM events WHERE event = '$pageview' AND timestamp >= now() - ${interval} GROUP BY properties.$device_type ORDER BY c DESC LIMIT 6`,
      ),
      runHogQL(
        host,
        projectId,
        apiKey,
        `SELECT properties.$browser, count() AS c FROM events WHERE event = '$pageview' AND timestamp >= now() - ${interval} GROUP BY properties.$browser ORDER BY c DESC LIMIT 6`,
      ),
      runHogQL(
        host,
        projectId,
        apiKey,
        `SELECT properties.$os, count() AS c FROM events WHERE event = '$pageview' AND timestamp >= now() - ${interval} GROUP BY properties.$os ORDER BY c DESC LIMIT 6`,
      ),
      runHogQL(
        host,
        projectId,
        apiKey,
        `SELECT coalesce(properties.$exception_message, properties.$exception_type, 'Unknown error') AS msg, count() AS c, max(timestamp) FROM events WHERE event = '$exception' AND timestamp >= now() - ${interval} GROUP BY msg ORDER BY c DESC LIMIT 10`,
      ).catch(() => []),
    ]);

    const totals = totalsRows[0] ?? [0, 0];
    return {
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
      recentErrors: errorRows.map((row) => ({
        message: typeof row[0] === 'string' && row[0].trim() ? row[0].trim() : 'Unknown error',
        count: Number(row[1] ?? 0),
        lastSeen: typeof row[2] === 'string' ? row[2] : '',
      })),
    };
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
