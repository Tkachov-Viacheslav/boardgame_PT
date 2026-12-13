import type { Metadata, Viewport } from 'next';
import { Literata, Manrope } from 'next/font/google';
import type { ReactNode } from 'react';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { Analytics } from '@vercel/analytics/next';
import { AuthProvider } from '@/components/auth/AuthProvider';
import './globals.css';

const literata = Literata({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-literata',
  display: 'swap',
});

const manrope = Manrope({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-manrope',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'PIXEL TABLE SPACE — Онлайн-настілки з друзями',
  description: '',
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? 'https://pixel-table-space.vercel.app',
  ),
  openGraph: {
    title: 'PIXEL TABLE SPACE — Онлайн-настілки з друзями',
    type: 'website',
    locale: 'uk_UA',
    siteName: 'PIXEL TABLE SPACE',
    images: [
      {
        url: '/games/checkers.webp',
        width: 1024,
        height: 1024,
        alt: 'Сова грає в шашки на дерев’яній дошці',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PIXEL TABLE SPACE — Онлайн-настілки з друзями',
    images: ['/games/checkers.webp'],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#F6F1E7',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>): JSX.Element {
  return (
    <html lang="uk" className={`${literata.variable} ${manrope.variable}`}>
      <body className="min-h-[100dvh] bg-canvas font-sans text-textPrimary antialiased">
        <AuthProvider>{children}</AuthProvider>
        <SpeedInsights />
        <Analytics />
      </body>
    </html>
  );
}
