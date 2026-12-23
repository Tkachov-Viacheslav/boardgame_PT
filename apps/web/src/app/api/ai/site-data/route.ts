import { NextResponse } from 'next/server';
import { CATALOG_GAME_ORDER, CATALOG_GAMES } from '@/lib/gameCatalog';
import { GAME_RULES } from '@/lib/gameRules';

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? 'https://pixel-table-space.vercel.app';

export function GET(): NextResponse {
  const games = CATALOG_GAME_ORDER.map((id) => ({
    ...CATALOG_GAMES[id],
    rules: GAME_RULES[id],
  }));

  return NextResponse.json(
    {
      schemaVersion: 1,
      locale: 'uk',
      site: {
        name: 'PIXEL TABLE SPACE',
        url: SITE_URL,
        description:
          'Україномовний портал для онлайн-ігор у настільні та карткові ігри.',
      },
      games,
    },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
      },
    },
  );
}
