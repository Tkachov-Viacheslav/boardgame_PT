'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import type { GameId } from '@boardgame/shared';
import { ActiveRoomBanner } from '@/components/portal/ActiveRoomBanner';
import { CatalogCards } from '@/components/portal/CatalogCards';
import { PortalHeader } from '@/components/portal/PortalHeader';
import { PublicRoomsSection } from '@/components/portal/PublicRoomsSection';

const CreateRoomModal = dynamic(
  () => import('@/components/portal/CreateRoomModal').then((m) => m.CreateRoomModal),
  { ssr: false },
);

const GameRulesModal = dynamic(
  () => import('@/components/shared/GameRulesModal').then((m) => m.GameRulesModal),
  { ssr: false },
);

export default function HomePage(): JSX.Element {
  const [selectedGame, setSelectedGame] = useState<GameId | null>(null);
  const [rulesGame, setRulesGame] = useState<GameId | null>(null);

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <PortalHeader />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 pb-16 pt-10 sm:px-8 sm:pt-14">
        <ActiveRoomBanner />

        <div className="mb-10 max-w-xl text-center sm:mb-12">
          <h1 className="font-serif text-4xl font-medium tracking-tight text-textPrimary sm:text-5xl">
            Оберіть гру
          </h1>
        </div>

        <CatalogCards onSelectGame={setSelectedGame} onOpenRules={setRulesGame} />

        <PublicRoomsSection />
      </main>

      <CreateRoomModal
        gameId={selectedGame}
        onClose={() => setSelectedGame(null)}
      />

      <GameRulesModal
        gameId={rulesGame}
        onClose={() => setRulesGame(null)}
        onPlayGame={(id) => {
          setRulesGame(null);
          setSelectedGame(id);
        }}
      />
    </div>
  );
}
