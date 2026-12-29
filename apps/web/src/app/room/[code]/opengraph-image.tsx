import { RoomCodeSchema } from '@boardgame/shared';
import { CATALOG_GAMES } from '@/lib/gameCatalog';
import {
  OG_IMAGE_CONTENT_TYPE,
  OG_IMAGE_SIZE,
  formatGamesCountUk,
  renderOgCard,
} from '@/lib/ogCard';
import { fetchRoomStatusGameId } from '@/lib/roomMetadata';

export const alt = 'Кімната гри — PIXEL TABLE SPACE';
export const size = OG_IMAGE_SIZE;
export const contentType = OG_IMAGE_CONTENT_TYPE;

interface Props {
  params: Promise<{ code: string }>;
}

export default async function OpenGraphImage({ params }: Props) {
  const { code: rawCode } = await params;
  const parsed = RoomCodeSchema.safeParse(rawCode);
  if (!parsed.success) {
    return renderOgCard({
      badge: 'Кімната гри',
      title: 'Приєднуйтеся до столу',
      subtitle: `${formatGamesCountUk()} українською без реєстрації.`,
      accent: 'terracotta',
    });
  }

  const code = parsed.data;
  const gameId = await fetchRoomStatusGameId(code);
  if (!gameId) {
    return renderOgCard({
      badge: `Кімната ${code}`,
      title: 'Запрошення за стіл',
      subtitle: 'Перейдіть за посиланням, щоб приєднатися до гри з друзями.',
      accent: 'terracotta',
      stats: [{ value: code, label: 'код кімнати' }],
    });
  }

  const game = CATALOG_GAMES[gameId];
  return renderOgCard({
    badge: `Кімната ${code}`,
    title: game.titleUk,
    subtitle: game.summaryUk,
    accent: 'terracotta',
    stats: [
      { value: code, label: 'код кімнати' },
      { value: game.playersPillUk, label: 'формат' },
    ],
  });
}
