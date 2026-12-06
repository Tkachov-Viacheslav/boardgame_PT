import type { Metadata, Viewport } from 'next';
import { Literata, Manrope } from 'next/font/google';
import type { ReactNode } from 'react';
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
  description: 'Затишний простір для партій із друзями без реєстрації',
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
        {children}
      </body>
    </html>
  );
}
