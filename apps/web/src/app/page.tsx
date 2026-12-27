import { HomePortalClient } from '@/components/portal/HomePortalClient';
import { PortalHeader } from '@/components/portal/PortalHeader';
import { TelegramPromoBanner } from '@/components/portal/TelegramPromoBanner';
import { NewYearDecorations } from '@/components/seasonal/NewYearDecorations';

export default function HomePage(): React.JSX.Element {
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <PortalHeader />
      <NewYearDecorations />

      <HomePortalClient
        heroSlot={
          <>
            <TelegramPromoBanner />
            <div className="mb-5 flex max-w-xl flex-col items-center text-center sm:mb-6">
              <h1 className="font-serif text-4xl font-medium tracking-tight text-textPrimary sm:text-5xl">
                Оберіть гру
              </h1>
            </div>
          </>
        }
      />
    </div>
  );
}
