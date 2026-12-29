import { OG_IMAGE_CONTENT_TYPE, OG_IMAGE_SIZE, renderOgCard } from '@/lib/ogCard';
import { fetchPublicProfileServer } from '@/lib/publicProfile';

export const alt = 'Профіль гравця — PIXEL TABLE SPACE';
export const size = OG_IMAGE_SIZE;
export const contentType = OG_IMAGE_CONTENT_TYPE;

interface Props {
  params: Promise<{ handle: string }>;
}

export default async function OpenGraphImage({ params }: Props) {
  const { handle } = await params;
  const data = await fetchPublicProfileServer(handle);
  if (!data) {
    return renderOgCard({
      badge: 'Профіль гравця',
      title: 'PIXEL TABLE SPACE',
      subtitle: 'Публічна статистика гравців, серії перемог та турнірні кубки.',
      accent: 'olive',
    });
  }

  const totalGames = data.stats.reduce((sum, s) => sum + s.gamesPlayed, 0);
  const totalWins = data.stats.reduce((sum, s) => sum + s.wins, 0);
  const handleLabel = data.profile.handle ? `@${data.profile.handle}` : 'Профіль гравця';

  return renderOgCard({
    badge: handleLabel,
    title: data.profile.displayName,
    subtitle: 'Публічний профіль гравця на порталі PIXEL TABLE SPACE.',
    accent: 'olive',
    stats: [
      { value: String(totalGames), label: 'партій' },
      { value: String(totalWins), label: 'перемог' },
      { value: String(data.trophies.length), label: 'кубків' },
    ],
  });
}
