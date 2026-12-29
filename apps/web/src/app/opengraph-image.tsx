import {
  OG_IMAGE_CONTENT_TYPE,
  OG_IMAGE_SIZE,
  TOTAL_GAMES_COUNT,
  formatGamesCountUk,
  renderOgCard,
} from '@/lib/ogCard';

export const alt = 'PIXEL TABLE SPACE — Онлайн-настілки з друзями';
export const size = OG_IMAGE_SIZE;
export const contentType = OG_IMAGE_CONTENT_TYPE;

export default function OpenGraphImage() {
  return renderOgCard({
    badge: 'Онлайн-портал настільних ігор',
    title: 'PIXEL TABLE SPACE',
    subtitle: `${formatGamesCountUk()} українською: кімнати без реєстрації, AI-боти та турніри 1 на 1.`,
    accent: 'terracotta',
    stats: [
      { value: String(TOTAL_GAMES_COUNT), label: 'ігор у каталозі' },
      { value: 'Без входу', label: 'створюйте кімнати' },
      { value: '1 на 1', label: 'турнірні сітки' },
    ],
  });
}
