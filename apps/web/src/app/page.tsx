'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Trophy } from 'lucide-react';
import type { GameId } from '@boardgame/shared';
import { ActiveRoomBanner } from '@/components/portal/ActiveRoomBanner';
import { CatalogCards } from '@/components/portal/CatalogCards';
import { PortalHeader } from '@/components/portal/PortalHeader';
import { PublicRoomsSection } from '@/components/portal/PublicRoomsSection';

const CreateRoomModal = dynamic(
  () => import('@/components/portal/CreateRoomModal').then((m) => m.CreateRoomModal),
  { ssr: false },
);

const CreateTournamentModal = dynamic(
  () =>
    import('@/components/portal/CreateTournamentModal').then(
      (m) => m.CreateTournamentModal,
    ),
  { ssr: false },
);

const GameRulesModal = dynamic(
  () => import('@/components/shared/GameRulesModal').then((m) => m.GameRulesModal),
  { ssr: false },
);

export default function HomePage(): JSX.Element {
  const [selectedGame, setSelectedGame] = useState<GameId | null>(null);
  const [rulesGame, setRulesGame] = useState<GameId | null>(null);
  const [tournamentModalOpen, setTournamentModalOpen] = useState<boolean>(false);

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <PortalHeader />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 pb-16 pt-10 sm:px-8 sm:pt-14">
        <ActiveRoomBanner />

        <div className="mb-8 flex max-w-xl flex-col items-center gap-4 text-center sm:mb-10">
          <h1 className="font-serif text-4xl font-medium tracking-tight text-textPrimary sm:text-5xl">
            Оберіть гру
          </h1>
          <button
            type="button"
            onClick={() => setTournamentModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-2xl border border-terracotta/35 bg-terracotta/10 px-4 py-2 text-sm font-semibold text-terracotta transition hover:bg-terracotta hover:text-onAccent active:scale-[0.98]"
          >
            <Trophy className="h-4 w-4" />
            Провести турнір (сітка 1 на 1)
          </button>
        </div>

        <CatalogCards onSelectGame={setSelectedGame} onOpenRules={setRulesGame} />

        <PublicRoomsSection />
      </main>

      {selectedGame && (
        <CreateRoomModal
          gameId={selectedGame}
          onClose={() => setSelectedGame(null)}
        />
      )}

      {tournamentModalOpen && (
        <CreateTournamentModal
          isOpen
          onClose={() => setTournamentModalOpen(false)}
        />
      )}

      {rulesGame && (
        <GameRulesModal
          gameId={rulesGame}
          onClose={() => setRulesGame(null)}
          onPlayGame={(id) => {
            setRulesGame(null);
            setSelectedGame(id);
          }}
        />
      )}
    </div>
  );
}
