import { TournamentCodeSchema } from '@boardgame/shared';
import { CATALOG_GAMES } from '@/lib/gameCatalog';
import { OG_IMAGE_CONTENT_TYPE, OG_IMAGE_SIZE, renderOgCard } from '@/lib/ogCard';
import { fetchTournamentStatusGameId } from '@/lib/roomMetadata';

export const alt = 'Турнір — PIXEL TABLE SPACE';
export const size = OG_IMAGE_SIZE;
export const contentType = OG_IMAGE_CONTENT_TYPE;

interface Props {
  params: Promise<{ code: string }>;
}

export default async function OpenGraphImage({ params }: Props) {
  const { code: rawCode } = await params;
  const parsed = TournamentCodeSchema.safeParse(rawCode);
  if (!parsed.success) {
    return renderOgCard({
      badge: 'Турнір',
      title: 'Турнірна сітка 1 на 1',
      subtitle: 'Приєднуйтеся до змагання на PIXEL TABLE SPACE.',
      accent: 'olive',
    });
  }

  const code = parsed.data;
  const gameId = await fetchTournamentStatusGameId(code);
  if (!gameId) {
    return renderOgCard({
      badge: `Турнір ${code}`,
      title: 'Змагання 1 на 1',
      subtitle: 'Перейдіть за посиланням, щоб долучитися до турнірної сітки.',
      accent: 'olive',
      stats: [{ value: code, label: 'код турніру' }],
    });
  }

  const game = CATALOG_GAMES[gameId];
  return renderOgCard({
    badge: `Турнір • ${code}`,
    title: game.titleUk,
    subtitle: `Вибування після поразки у грі «${game.titleUk}». Приєднуйтеся до сітки!`,
    accent: 'olive',
    stats: [
      { value: code, label: 'код турніру' },
      { value: '1 на 1', label: 'сітка' },
    ],
  });
}
