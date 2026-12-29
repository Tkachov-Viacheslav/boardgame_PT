import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, UserX } from 'lucide-react';
import { PublicProfileView } from '@/components/auth/PublicProfileView';
import { fetchPublicProfileServer } from '@/lib/publicProfile';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ handle: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { handle } = await params;
  const data = await fetchPublicProfileServer(handle);
  if (!data) {
    return {
      title: 'Профіль не знайдено — PIXEL TABLE SPACE',
      description: 'Гравець не знайдений на порталі PIXEL TABLE SPACE.',
    };
  }

  const totalGames = data.stats.reduce((sum, s) => sum + s.gamesPlayed, 0);
  const totalWins = data.stats.reduce((sum, s) => sum + s.wins, 0);
  const description = `Профіль гравця ${data.profile.displayName}: ${totalGames} партій, ${totalWins} перемог, ${data.trophies.length} кубків.`;

  return {
    title: `${data.profile.displayName} — Профіль гравця | PIXEL TABLE SPACE`,
    description,
    openGraph: {
      title: `${data.profile.displayName} — PIXEL TABLE SPACE`,
      description,
      type: 'profile',
    },
  };
}

export default async function PublicProfilePage({ params }: PageProps) {
  const { handle } = await params;
  const data = await fetchPublicProfileServer(handle);

  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-borderWarm bg-surface p-7 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-terracotta/12 text-terracotta">
            <UserX className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-serif text-xl font-bold text-textPrimary">
            Профіль не знайдено
          </h1>
          <p className="mt-2 text-xs text-textMuted">
            Можливо, гравець ще не входив через Discord або посилання містить помилку.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-terracotta px-4 py-2.5 text-xs font-semibold text-onAccent transition hover:opacity-95"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Повернутися на головну
          </Link>
        </div>
      </main>
    );
  }

  return <PublicProfileView data={data} />;
}
