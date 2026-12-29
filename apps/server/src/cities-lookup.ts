export interface CityLookupResult {
  nameUk: string;
  countryCode: string;
  population: number;
  descriptionUk: string | null;
  aliases: string[];
  wikidataId: string;
}

const WIKIDATA_API = 'https://www.wikidata.org/w/api.php';
const FETCH_TIMEOUT_MS = 6_000;
const USER_AGENT = 'PixelTableSpace/1.0 (https://pixeltable.space)';

const COUNTRY_QID_TO_ISO2: Record<string, string> = {
  Q212: 'UA', Q36: 'PL', Q142: 'FR', Q183: 'DE', Q30: 'US', Q145: 'GB',
  Q38: 'IT', Q29: 'ES', Q159: 'RU', Q184: 'BY', Q218: 'RO', Q28: 'HU',
  Q214: 'SK', Q213: 'CZ', Q217: 'MD', Q43: 'TR', Q17: 'JP', Q148: 'CN',
  Q16: 'CA', Q408: 'AU', Q155: 'BR', Q668: 'IN', Q41: 'GR', Q45: 'PT',
  Q55: 'NL', Q31: 'BE', Q39: 'CH', Q40: 'AT', Q34: 'SE', Q20: 'NO',
  Q33: 'FI', Q35: 'DK', Q219: 'BG', Q224: 'HR', Q403: 'RS', Q230: 'GE',
  Q232: 'KZ', Q801: 'IL', Q79: 'EG', Q884: 'KR', Q96: 'MX', Q414: 'AR',
  Q37: 'LT', Q211: 'LV', Q191: 'EE', Q27: 'IE', Q189: 'IS', Q229: 'CY',
};

interface WikidataSearchResponse {
  search?: Array<{ id?: string }>;
}

interface WikidataClaim {
  rank?: string;
  mainsnak?: {
    datavalue?: {
      value?: unknown;
    };
  };
}

interface WikidataEntity {
  id?: string;
  labels?: Record<string, { value?: string }>;
  descriptions?: Record<string, { value?: string }>;
  aliases?: Record<string, Array<{ value?: string }>>;
  claims?: Record<string, WikidataClaim[]>;
}

interface WikidataEntitiesResponse {
  entities?: Record<string, WikidataEntity>;
}

async function fetchWikidataJson<T>(params: Record<string, string>): Promise<T | null> {
  const qs = new URLSearchParams({ format: 'json', ...params });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  timer.unref?.();

  try {
    const res = await fetch(`${WIKIDATA_API}?${qs.toString()}`, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extractClaimEntityId(claims: WikidataClaim[] | undefined): string | null {
  if (!claims || claims.length === 0) return null;
  const preferred = claims.find((c) => c.rank === 'preferred') ?? claims[0];
  const val = preferred?.mainsnak?.datavalue?.value;
  if (val && typeof val === 'object' && typeof (val as { id?: unknown }).id === 'string') {
    return (val as { id: string }).id;
  }
  return null;
}

function extractPopulation(claims: WikidataClaim[] | undefined): number | null {
  if (!claims || claims.length === 0) return null;
  const preferred = claims.find((c) => c.rank === 'preferred') ?? claims[claims.length - 1];
  const val = preferred?.mainsnak?.datavalue?.value;
  if (val && typeof val === 'object' && typeof (val as { amount?: unknown }).amount === 'string') {
    const parsed = Number.parseInt((val as { amount: string }).amount, 10);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
  }
  return null;
}

async function resolveCountryIso2(countryQid: string | null): Promise<string> {
  if (!countryQid) return 'UA';
  const cached = COUNTRY_QID_TO_ISO2[countryQid];
  if (cached) return cached;

  const data = await fetchWikidataJson<WikidataEntitiesResponse>({
    action: 'wbgetentities',
    ids: countryQid,
    props: 'claims',
  });
  const entity = data?.entities?.[countryQid];
  const isoClaims = entity?.claims?.P297;
  const rawIso = isoClaims?.[0]?.mainsnak?.datavalue?.value;
  if (typeof rawIso === 'string' && rawIso.trim().length === 2) {
    const code = rawIso.trim().toUpperCase();
    COUNTRY_QID_TO_ISO2[countryQid] = code;
    return code;
  }
  return 'UA';
}

function scoreGeoEntity(entity: WikidataEntity): number {
  let score = 0;
  if (entity.claims?.P1082?.length) score += 3; // population
  if (entity.claims?.P625?.length) score += 2;  // coordinate location
  if (entity.claims?.P17?.length) score += 2;   // country
  if (entity.labels?.uk?.value) score += 1;
  return score;
}

export async function lookupCityInWikidata(rawQuery: string): Promise<CityLookupResult | null> {
  const query = rawQuery.trim();
  if (query.length < 2) return null;

  const searchData = await fetchWikidataJson<WikidataSearchResponse>({
    action: 'wbsearchentities',
    search: query,
    language: 'uk',
    uselang: 'uk',
    type: 'item',
    limit: '6',
  });

  const ids = (searchData?.search ?? [])
    .map((item) => item.id)
    .filter((id): id is string => typeof id === 'string' && id.startsWith('Q'));

  if (ids.length === 0) return null;

  const entitiesData = await fetchWikidataJson<WikidataEntitiesResponse>({
    action: 'wbgetentities',
    ids: ids.join('|'),
    languages: 'uk|en',
    props: 'labels|descriptions|aliases|claims',
  });

  const candidates = ids
    .map((id) => entitiesData?.entities?.[id])
    .filter((e): e is WikidataEntity => Boolean(e))
    .filter((e) => Boolean(e.claims?.P625?.length || e.claims?.P1082?.length));

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => scoreGeoEntity(b) - scoreGeoEntity(a));
  const best = candidates[0]!;

  const nameUk = best.labels?.uk?.value?.trim() || best.labels?.en?.value?.trim() || query;
  const descriptionUk = best.descriptions?.uk?.value?.trim() ?? null;
  const countryQid = extractClaimEntityId(best.claims?.P17);
  const countryCode = await resolveCountryIso2(countryQid);
  const population = extractPopulation(best.claims?.P1082) ?? 5000;
  const aliases = (best.aliases?.uk ?? [])
    .map((a) => a.value?.trim() ?? '')
    .filter((a) => a.length >= 2 && a.toLowerCase() !== nameUk.toLowerCase())
    .slice(0, 5);

  return {
    nameUk,
    countryCode,
    population,
    descriptionUk,
    aliases,
    wikidataId: best.id ?? ids[0]!,
  };
}
