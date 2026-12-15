import type { Metadata } from 'next';
import {
  RoomCodeSchema,
  TournamentCodeSchema,
  type GameId,
} from '@boardgame/shared';
import { CATALOG_GAMES, GAME_ICON_SRC } from '@/lib/gameCatalog';

const STATUS_FETCH_TIMEOUT_MS = 1_800;
const SITE_NAME = 'PIXEL TABLE SPACE';

interface EntityStatusResponse {
  exists?: boolean;
  gameId?: unknown;
}

function normalizeBaseUrl(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return null;
  }
  return trimmed.replace(/\/+$/, '');
}

export function getMetadataServerUrls(env: NodeJS.ProcessEnv = process.env): string[] {
  const primary = normalizeBaseUrl(env.PRIMARY_SERVER_URL ?? env.NEXT_PUBLIC_SERVER_URL);
  const fallback = normalizeBaseUrl(
    env.FALLBACK_SERVER_URL ?? env.NEXT_PUBLIC_FALLBACK_SERVER_URL,
  );

  const urls: string[] = [];
  if (primary) {
    urls.push(primary);
  }
  if (fallback && fallback !== primary) {
    urls.push(fallback);
  }
  if (urls.length === 0) {
    urls.push('http://localhost:8080');
  }
  return urls;
}

function isKnownGameId(value: unknown): value is GameId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(CATALOG_GAMES, value);
}

async function fetchStatusGameId(
  endpointPath: string,
  fetchImpl: typeof fetch = fetch,
  env: NodeJS.ProcessEnv = process.env,
): Promise<GameId | null> {
  const baseUrls = getMetadataServerUrls(env);

  for (const baseUrl of baseUrls) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), STATUS_FETCH_TIMEOUT_MS);
    try {
      const res = await fetchImpl(`${baseUrl}${endpointPath}`, {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!res.ok) {
        continue;
      }
      const data = (await res.json()) as EntityStatusResponse;
      if (data.exists && isKnownGameId(data.gameId)) {
        return data.gameId;
      }
    } catch {
      // Переходимо до резервного сервера або повертаємо стандартні метадані
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

function buildGameShareMetadata(params: {
  gameId: GameId;
  pageTitle: string;
  shareTitle: string;
  description: string;
}): Metadata {
  const game = CATALOG_GAMES[params.gameId];
  const imageUrl = GAME_ICON_SRC[params.gameId];

  return {
    title: params.pageTitle,
    description: params.description,
    openGraph: {
      title: params.shareTitle,
      description: params.description,
      type: 'website',
      locale: 'uk_UA',
      siteName: SITE_NAME,
      images: [
        {
          url: imageUrl,
          width: 1024,
          height: 1024,
          alt: game.titleUk,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: params.shareTitle,
      description: params.description,
      images: [imageUrl],
    },
  };
}

export async function buildRoomMetadata(
  rawCode: string,
  fetchImpl: typeof fetch = fetch,
  env: NodeJS.ProcessEnv = process.env,
): Promise<Metadata> {
  const parsed = RoomCodeSchema.safeParse(rawCode);
  if (!parsed.success) {
    return { title: `Кімната | ${SITE_NAME}` };
  }

  const code = parsed.data;
  const gameId = await fetchStatusGameId(`/rooms/${encodeURIComponent(code)}/status`, fetchImpl, env);
  if (!gameId) {
    return { title: `Кімната ${code} | ${SITE_NAME}` };
  }

  const game = CATALOG_GAMES[gameId];
  return buildGameShareMetadata({
    gameId,
    pageTitle: `${game.titleUk} — Кімната ${code} | ${SITE_NAME}`,
    shareTitle: `${game.titleUk} — Кімната ${code}`,
    description: `Приєднуйтеся до кімнати ${code} у грі «${game.titleUk}». ${game.summaryUk}`,
  });
}

export async function buildTournamentMetadata(
  rawCode: string,
  fetchImpl: typeof fetch = fetch,
  env: NodeJS.ProcessEnv = process.env,
): Promise<Metadata> {
  const parsed = TournamentCodeSchema.safeParse(rawCode);
  if (!parsed.success) {
    return { title: `Турнір | ${SITE_NAME}` };
  }

  const code = parsed.data;
  const gameId = await fetchStatusGameId(
    `/tournaments/${encodeURIComponent(code)}/status`,
    fetchImpl,
    env,
  );
  if (!gameId) {
    return { title: `Турнір ${code} | ${SITE_NAME}` };
  }

  const game = CATALOG_GAMES[gameId];
  return buildGameShareMetadata({
    gameId,
    pageTitle: `Турнір: ${game.titleUk} (${code}) | ${SITE_NAME}`,
    shareTitle: `Турнір: ${game.titleUk} — ${code}`,
    description: `Приєднуйтеся до турніру ${code} у грі «${game.titleUk}».`,
  });
}
