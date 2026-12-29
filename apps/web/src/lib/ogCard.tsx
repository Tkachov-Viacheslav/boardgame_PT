import { ImageResponse } from 'next/og';
import { CATALOG_GAMES } from '@/lib/gameCatalog';

export const OG_IMAGE_SIZE = { width: 1200, height: 630 } as const;
export const OG_IMAGE_CONTENT_TYPE = 'image/png';

export const TOTAL_GAMES_COUNT = Object.keys(CATALOG_GAMES).length;

export function formatGamesCountUk(count: number = TOTAL_GAMES_COUNT): string {
  const mod100 = Math.abs(count) % 100;
  const mod10 = mod100 % 10;
  if (mod100 >= 11 && mod100 <= 14) {
    return `${count} ігор`;
  }
  if (mod10 === 1) {
    return `${count} гра`;
  }
  if (mod10 >= 2 && mod10 <= 4) {
    return `${count} гри`;
  }
  return `${count} ігор`;
}

export interface OgCardStat {
  label: string;
  value: string;
}

export interface OgCardProps {
  badge: string;
  title: string;
  subtitle: string;
  accent?: 'terracotta' | 'olive';
  stats?: readonly OgCardStat[];
  footer?: string;
}

export function renderOgCard(props: OgCardProps): ImageResponse {
  const accentColor = props.accent === 'olive' ? '#5E6F49' : '#B85A3A';
  const footerText = props.footer ?? 'pixel-table-space.vercel.app';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#F6F1E7',
          backgroundImage:
            'radial-gradient(circle at 92% 12%, rgba(184, 90, 58, 0.16), transparent 42%), radial-gradient(circle at 8% 88%, rgba(94, 111, 73, 0.16), transparent 45%)',
          padding: '56px 64px',
          color: '#261E18',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              backgroundColor: accentColor,
              color: '#FFFDF9',
              padding: '10px 22px',
              borderRadius: '999px',
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: '0.02em',
            }}
          >
            {props.badge}
          </div>
          <div
            style={{
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: '0.12em',
              color: '#6C5E53',
            }}
          >
            PIXEL TABLE SPACE
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', maxWidth: '1020px' }}>
          <div
            style={{
              fontSize: 66,
              fontWeight: 800,
              lineHeight: 1.08,
              color: '#261E18',
            }}
          >
            {props.title}
          </div>
          <div
            style={{
              fontSize: 30,
              lineHeight: 1.35,
              color: '#5C4F45',
            }}
          >
            {props.subtitle}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: '20px' }}>
            {props.stats?.map((stat) => (
              <div
                key={stat.label}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  backgroundColor: '#FFFDF9',
                  border: '2px solid #E2D6C3',
                  borderRadius: '20px',
                  padding: '14px 24px',
                  minWidth: '150px',
                }}
              >
                <div style={{ fontSize: 32, fontWeight: 800, color: accentColor }}>
                  {stat.value}
                </div>
                <div style={{ fontSize: 18, fontWeight: 600, color: '#6C5E53' }}>{stat.label}</div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 20, fontWeight: 600, color: '#7D6E62' }}>{footerText}</div>
        </div>
      </div>
    ),
    { ...OG_IMAGE_SIZE },
  );
}
