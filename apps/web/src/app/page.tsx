'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { GameId } from '@boardgame/shared';
import { ActiveRoomBanner } from '@/components/portal/ActiveRoomBanner';
import { CatalogCards } from '@/components/portal/CatalogCards';
import { PortalHeader } from '@/components/portal/PortalHeader';
import { PublicRoomsSection } from '@/components/portal/PublicRoomsSection';
import { TelegramPromoBanner } from '@/components/portal/TelegramPromoBanner';
import { NewYearDecorations } from '@/components/seasonal/NewYearDecorations';
import { usePortalAvailability } from '@/hooks/usePortalAvailability';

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

const HomePetWidget = dynamic(
  () => import('@/components/pet/HomePetWidget').then((m) => m.HomePetWidget),
  { ssr: false },
);

export default function HomePage(): JSX.Element {
  const [selectedGame, setSelectedGame] = useState<GameId | null>(null);
  const [rulesGame, setRulesGame] = useState<GameId | null>(null);
  const [tournamentModalOpen, setTournamentModalOpen] = useState<boolean>(false);
  const { maintenanceMode, disabledGames } = usePortalAvailability();

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <PortalHeader />
      <NewYearDecorations />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 pb-16 pt-6 sm:px-8 sm:pt-8">
        {maintenanceMode && (
          <div className="mb-4 flex w-full max-w-5xl items-center gap-2.5 rounded-2xl border border-terracotta/40 bg-terracotta/10 px-4 py-3 text-sm font-medium text-terracotta">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Триває технічне обслуговування — створення нових кімнат і турнірів тимчасово
              призупинено.
            </span>
          </div>
        )}
        <ActiveRoomBanner />
        <TelegramPromoBanner />

        <div className="mb-5 flex max-w-xl flex-col items-center text-center sm:mb-6">
          <h1 className="font-serif text-4xl font-medium tracking-tight text-textPrimary sm:text-5xl">
            Оберіть гру
          </h1>
        </div>

        <CatalogCards
          maintenanceMode={maintenanceMode}
          disabledGames={disabledGames}
          onSelectGame={setSelectedGame}
          onOpenRules={setRulesGame}
          onOpenTournament={() => setTournamentModalOpen(true)}
        />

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

      <HomePetWidget />
    </div>
  );
}
