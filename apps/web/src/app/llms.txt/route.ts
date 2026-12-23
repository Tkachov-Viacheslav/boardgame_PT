const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? 'https://pixel-table-space.vercel.app';

export function GET(): Response {
  const content = `# PIXEL TABLE SPACE

> Україномовний портал для онлайн-ігор у настільні та карткові ігри. Кімнати створюються без реєстрації; доступні матчі з друзями та AI-ботами.

## Дані для AI-асистентів

- [Каталог ігор і повні правила у форматі JSON](${SITE_URL}/api/ai/site-data): назви, кількість гравців, описи та правила українською.
- [Головна сторінка](${SITE_URL}/): каталог ігор та інформація про портал.

API повертає лише загальнодоступні описи ігор і правила. Дані кімнат, гравців і профілів не надаються.
`;

  return new Response(content, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
    },
  });
}
