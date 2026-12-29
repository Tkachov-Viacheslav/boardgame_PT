'use client';

import { useState } from 'react';
import {
  Armchair,
  Banknote,
  BookOpen,
  ChevronDown,
  Cookie,
  Crosshair,
  Crown,
  Feather,
  Footprints,
  Hammer,
  Handshake,
  Heart,
  Moon,
  MousePointerClick,
  Music,
  Pause,
  Play,
  Scissors,
  Snowflake,
  Sparkles,
  Target,
  Trees,
  Wand2,
  Waves,
  Wrench,
} from 'lucide-react';
import type { PetAdminCommand, PetBehavior, PetSnapshot } from './petTypes';
import { NEW_YEAR_THEME_ENABLED } from '@/lib/seasonalTheme';

interface PetAdminPanelProps {
  snapshot: PetSnapshot;
  canRead: boolean;
  canShoot: boolean;
  canBow: boolean;
  canPlayGuitar: boolean;
  canShred: boolean;
  canGnaw: boolean;
  canBuildDam: boolean;
  canThrowMoney: boolean;
  canSitThrone: boolean;
  canSwimPool: boolean;
  canFly: boolean;
  canCastMagic: boolean;
  onCommand: (command: PetAdminCommand) => void;
  onToggleAuto: () => void;
  onTestVisit?: () => void;
}

const BEHAVIOR_LABELS_UK: Record<PetBehavior, string> = {
  idle: 'Спокій',
  walk: 'Прогулянка',
  chase: 'Погоня за курсором',
  happy: 'Радіє',
  sleep: 'Спить',
  sit: 'Сидить на елементі',
  jump: 'Стрибок',
  shoot: 'Стріляє з лука',
  bow: 'Реверанс',
  guitar: 'Грає на гітарі',
  read: 'Читає книгу',
  shred: 'Дере картку',
  gnaw: 'Гризе картку',
  buildDam: 'Будує греблю',
  throwMoney: 'Розкидає гроші',
  throne: 'Сидить на троні',
  pool: 'Плаває в басейні',
  fetchTreat: 'Біжить за ласощами',
  snowPlay: 'Грається в снігу',
  fly: 'Летить із листом',
  wizard: 'Чаклує',
  drag: 'Перетягують',
};

const BASE_COMMAND_BUTTONS: Array<{
  command: PetAdminCommand;
  label: string;
  Icon: typeof Footprints;
}> = [
  { command: 'walk', label: 'Гуляти', Icon: Footprints },
  { command: 'perch', label: 'На кнопку', Icon: Sparkles },
  { command: 'perchWalk', label: 'Підійти і сісти', Icon: Footprints },
  { command: 'chase', label: 'За курсором', Icon: MousePointerClick },
  { command: 'happy', label: 'Радіти', Icon: Heart },
  { command: 'sleep', label: 'Спати', Icon: Moon },
  { command: 'treat', label: 'Ласощі', Icon: Cookie },
  { command: 'summon', label: 'Сюди', Icon: Crosshair },
];

export function PetAdminPanel({
  snapshot,
  canRead,
  canShoot,
  canBow,
  canPlayGuitar,
  canShred,
  canGnaw,
  canBuildDam,
  canThrowMoney,
  canSitThrone,
  canSwimPool,
  canFly,
  canCastMagic,
  onCommand,
  onToggleAuto,
  onTestVisit,
}: PetAdminPanelProps) {
  const [open, setOpen] = useState<boolean>(false);

  if (!open) {
    return (
      <button
        type="button"
        data-pet-ui="true"
        onClick={() => setOpen(true)}
        aria-label="Відкрити панель тестування улюбленця"
        className="pointer-events-auto fixed bottom-3 right-3 z-40 flex items-center gap-1.5 rounded-full border border-borderWarm bg-surface/95 px-3 py-1.5 text-xs font-semibold text-textPrimary shadow-md backdrop-blur transition hover:border-terracotta/50 hover:text-terracotta"
      >
        <Wrench className="h-3.5 w-3.5 text-terracotta" />
        <span>Тест улюбленця</span>
      </button>
    );
  }

  return (
    <aside
      data-pet-ui="true"
      aria-label="Адмін-панель тестування улюбленця"
      className="pointer-events-auto fixed bottom-3 right-3 z-40 w-64 rounded-2xl border border-borderWarm bg-surface/95 p-3 text-xs text-textPrimary shadow-xl backdrop-blur"
    >
      <div className="mb-2 flex items-center justify-between border-b border-borderWarm/70 pb-2">
        <span className="flex items-center gap-1.5 font-semibold">
          <Wrench className="h-3.5 w-3.5 text-terracotta" />
          Тест улюбленця
        </span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Згорнути панель тестування"
          className="rounded-md p-0.5 text-textMuted transition hover:bg-table hover:text-textPrimary"
        >
          <ChevronDown className="h-4 w-4" />
        </button>
      </div>

      <div className="mb-2.5 flex items-center justify-between rounded-xl bg-table/70 px-2.5 py-1.5 text-[11px]">
        <span className="font-medium text-textPrimary">
          {BEHAVIOR_LABELS_UK[snapshot.behavior]}
        </span>
        <span className="font-mono text-textMuted">
          {snapshot.x}, {snapshot.y}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {BASE_COMMAND_BUTTONS.map(({ command, label, Icon }) => (
          <button
            key={command}
            type="button"
            onClick={() => onCommand(command)}
            className="flex items-center gap-1.5 rounded-xl border border-borderWarm/80 bg-canvas/80 px-2.5 py-1.5 text-left font-medium text-textPrimary transition hover:border-terracotta/50 hover:bg-table"
          >
            <Icon className="h-3.5 w-3.5 shrink-0 text-terracotta" />
            <span className="truncate">{label}</span>
          </button>
        ))}
        {onTestVisit && (
          <button
            type="button"
            onClick={onTestVisit}
            className="flex items-center gap-1.5 rounded-xl border border-olive/40 bg-olive/10 px-2.5 py-1.5 text-left font-medium text-textPrimary transition hover:border-olive hover:bg-olive/20"
          >
            <Handshake className="h-3.5 w-3.5 shrink-0 text-olive" />
            <span className="truncate">Гість</span>
          </button>
        )}
        {canRead && (
          <button
            type="button"
            onClick={() => onCommand('read')}
            className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl border border-olive/50 bg-olive/10 px-2.5 py-1.5 font-semibold text-olive transition hover:bg-olive/20"
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" />
            <span>Читати книгу</span>
          </button>
        )}
        {canFly && (
          <button
            type="button"
            onClick={() => onCommand('fly')}
            className="flex items-center gap-1.5 rounded-xl border border-terracotta/50 bg-terracotta/10 px-2.5 py-1.5 font-semibold text-terracotta transition hover:bg-terracotta/20"
          >
            <Feather className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Політ</span>
          </button>
        )}
        {canCastMagic && (
          <button
            type="button"
            onClick={() => onCommand('wizard')}
            className="flex items-center gap-1.5 rounded-xl border border-olive/50 bg-olive/10 px-2.5 py-1.5 font-semibold text-olive transition hover:bg-olive/20"
          >
            <Wand2 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Чаклувати</span>
          </button>
        )}
        {canShoot && (
          <button
            type="button"
            onClick={() => onCommand('shoot')}
            className="flex items-center gap-1.5 rounded-xl border border-olive/50 bg-olive/10 px-2.5 py-1.5 font-semibold text-olive transition hover:bg-olive/20"
          >
            <Target className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Постріл</span>
          </button>
        )}
        {canBow && (
          <button
            type="button"
            onClick={() => onCommand('bow')}
            className="flex items-center gap-1.5 rounded-xl border border-terracotta/50 bg-terracotta/10 px-2.5 py-1.5 font-semibold text-terracotta transition hover:bg-terracotta/20"
          >
            <Crown className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Реверанс</span>
          </button>
        )}
        {canThrowMoney && (
          <button
            type="button"
            onClick={() => onCommand('money')}
            className="flex items-center gap-1.5 rounded-xl border border-olive/50 bg-olive/10 px-2.5 py-1.5 font-semibold text-olive transition hover:bg-olive/20"
          >
            <Banknote className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Гроші</span>
          </button>
        )}
        {canSitThrone && (
          <button
            type="button"
            onClick={() => onCommand('throne')}
            className="flex items-center gap-1.5 rounded-xl border border-terracotta/50 bg-terracotta/10 px-2.5 py-1.5 font-semibold text-terracotta transition hover:bg-terracotta/20"
          >
            <Armchair className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">На трон</span>
          </button>
        )}
        {canSwimPool && (
          <button
            type="button"
            onClick={() => onCommand('pool')}
            className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl border border-olive/50 bg-olive/10 px-2.5 py-1.5 font-semibold text-olive transition hover:bg-olive/20"
          >
            <Waves className="h-3.5 w-3.5 shrink-0" />
            <span>Надути басейн</span>
          </button>
        )}
        {canPlayGuitar && (
          <button
            type="button"
            onClick={() => onCommand('guitar')}
            className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl border border-olive/50 bg-olive/10 px-2.5 py-1.5 font-semibold text-olive transition hover:bg-olive/20"
          >
            <Music className="h-3.5 w-3.5 shrink-0" />
            <span>Грати на гітарі</span>
          </button>
        )}
        {NEW_YEAR_THEME_ENABLED && (
          <button
            type="button"
            onClick={() => onCommand('snow')}
            className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl border border-olive/50 bg-olive/10 px-2.5 py-1.5 font-semibold text-olive transition hover:bg-olive/20"
          >
            <Snowflake className="h-3.5 w-3.5 shrink-0" />
            <span>Стрибнути в сніг</span>
          </button>
        )}
        {canShred && (
          <button
            type="button"
            onClick={() => onCommand('shred')}
            className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl border border-terracotta/50 bg-terracotta/10 px-2.5 py-1.5 font-semibold text-terracotta transition hover:bg-terracotta/20"
          >
            <Scissors className="h-3.5 w-3.5 shrink-0" />
            <span>Драти картку</span>
          </button>
        )}
        {canGnaw && (
          <button
            type="button"
            onClick={() => onCommand('gnaw')}
            className="flex items-center gap-1.5 rounded-xl border border-terracotta/50 bg-terracotta/10 px-2.5 py-1.5 font-semibold text-terracotta transition hover:bg-terracotta/20"
          >
            <Trees className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Гризти</span>
          </button>
        )}
        {canBuildDam && (
          <button
            type="button"
            onClick={() => onCommand('buildDam')}
            className="flex items-center gap-1.5 rounded-xl border border-olive/50 bg-olive/10 px-2.5 py-1.5 font-semibold text-olive transition hover:bg-olive/20"
          >
            <Hammer className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Гребля</span>
          </button>
        )}
      </div>

      <div className="mt-2 flex items-center gap-1.5 border-t border-borderWarm/70 pt-2">
        <button
          type="button"
          onClick={onToggleAuto}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-borderWarm/80 bg-canvas/80 px-2.5 py-1.5 font-medium transition hover:border-olive/60 hover:bg-table"
        >
          {snapshot.autoBehavior ? (
            <>
              <Pause className="h-3.5 w-3.5 text-olive" />
              <span>Авто: Увімк.</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5 text-terracotta" />
              <span>Авто: Пауза</span>
            </>
          )}
        </button>
        <button
          type="button"
          onClick={() => onCommand('idle')}
          className="rounded-xl border border-borderWarm/80 bg-canvas/80 px-2.5 py-1.5 font-medium text-textMuted transition hover:bg-table hover:text-textPrimary"
        >
          Спокій
        </button>
      </div>
    </aside>
  );
}
