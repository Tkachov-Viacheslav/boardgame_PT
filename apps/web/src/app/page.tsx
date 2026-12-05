import { GAME_IDS } from '@boardgame/shared';

export default function HomePage(): JSX.Element {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-6 py-12 text-center">
      <div className="rounded-2xl border border-borderWarm bg-surface p-8 shadow-sm">
        <h1 className="font-serif text-3xl font-semibold text-textPrimary">
          Вечір настільних ігор
        </h1>
        <p className="mt-3 text-base text-textMuted">
          Оберіть гру ({GAME_IDS.join(', ')}) та запросіть друзів за спільний стіл.
        </p>
      </div>
    </main>
  );
}
