import type { Metadata } from 'next';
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
  title: 'Вечір настільних ігор — Шашки та Дурень онлайн',
  description: 'Затишний онлайн-стіл для гри в шашки та дурня з друзями',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>): JSX.Element {
  return (
    <html lang="uk" className={`${literata.variable} ${manrope.variable}`}>
      <body className="min-h-screen bg-canvas font-sans text-textPrimary antialiased">
        {children}
      </body>
    </html>
  );
}
