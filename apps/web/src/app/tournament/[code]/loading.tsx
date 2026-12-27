import { Loader2 } from 'lucide-react';

export default function TournamentLoading(): React.JSX.Element {
  return (
    <div className="flex h-[100dvh] flex-col items-center justify-center gap-3 bg-canvas p-4 text-center">
      <Loader2 className="h-7 w-7 animate-spin text-terracotta" />
      <p className="font-serif text-lg font-medium text-textPrimary">
        Відкриваємо турнір…
      </p>
    </div>
  );
}
