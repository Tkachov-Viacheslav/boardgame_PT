'use client';

import { useEffect, useRef, useState } from 'react';
import {
  TURN_TIMER_OPTIONS,
  type AckResponse,
  type GameId,
  type TurnTimerOption,
} from '@boardgame/shared';
import { Clock, Globe, Lock, SlidersHorizontal } from 'lucide-react';
import {
  GameModeChips,
  GameSelector,
  asConfigRecord,
} from '@/components/shared/game-config';
import { cn } from '@/lib/cn';
import { formatTurnTimerLabel } from '@/lib/gameCatalog';

export interface LobbySettingsPanelProps {
  gameId: GameId;
  turnTimerSec: TurnTimerOption;
  gameConfig: unknown;
  isPublic?: boolean;
  onUpdateSettings: (payload: {
    gameId?: GameId;
    turnTimerSec?: TurnTimerOption;
    gameConfig?: unknown;
    isPublic?: boolean;
  }) => Promise<AckResponse> | void;
}

interface PendingSettings {
  gameId?: GameId;
  turnTimerSec?: TurnTimerOption;
  isPublic?: boolean;
  configPatch?: Record<string, unknown>;
}

export function LobbySettingsPanel({
  gameId,
  turnTimerSec,
  gameConfig,
  isPublic = false,
  onUpdateSettings,
}: LobbySettingsPanelProps): React.JSX.Element {
  const [pending, setPending] = useState<PendingSettings>({});
  const requestSeqRef = useRef<number>(0);

  useEffect(() => {
    setPending({});
  }, [gameId, turnTimerSec, gameConfig, isPublic]);

  const effectiveGameId = pending.gameId ?? gameId;
  const effectiveTurnTimerSec = pending.turnTimerSec ?? turnTimerSec;
  const effectiveIsPublic = pending.isPublic ?? isPublic;
  const effectiveConfig =
    pending.gameId !== undefined && pending.gameId !== gameId
      ? (pending.configPatch ?? {})
      : { ...asConfigRecord(gameConfig), ...pending.configPatch };

  const applySettings = (payload: {
    gameId?: GameId;
    turnTimerSec?: TurnTimerOption;
    gameConfig?: Record<string, unknown>;
    isPublic?: boolean;
  }): void => {
    requestSeqRef.current += 1;
    const seq = requestSeqRef.current;

    setPending((prev) => {
      if (payload.gameId !== undefined && payload.gameId !== gameId) {
        return {
          ...prev,
          gameId: payload.gameId,
          configPatch: payload.gameConfig,
        };
      }
      return {
        ...prev,
        ...(payload.turnTimerSec !== undefined ? { turnTimerSec: payload.turnTimerSec } : {}),
        ...(payload.isPublic !== undefined ? { isPublic: payload.isPublic } : {}),
        ...(payload.gameConfig !== undefined
          ? { configPatch: { ...prev.configPatch, ...payload.gameConfig } }
          : {}),
      };
    });

    const result = onUpdateSettings(payload);
    if (result && typeof result.then === 'function') {
      void result.then((ack) => {
        if (!ack.ok && requestSeqRef.current === seq) {
          setPending({});
        }
      });
    }
  };

  return (
    <div className="divide-y divide-borderWarm/60 rounded-2xl border border-borderWarm bg-canvas/75 px-4 py-3.5">
      <div className="space-y-2.5 pb-3">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-textMuted">
          <SlidersHorizontal className="h-3.5 w-3.5 text-terracotta" />
          <span>Налаштування кімнати</span>
        </div>

        <GameSelector
          gameId={effectiveGameId}
          onSelectGame={(nextGameId) =>
            applySettings(
              nextGameId === 'investigation'
                ? { gameId: nextGameId, turnTimerSec: 0 }
                : { gameId: nextGameId },
            )
          }
        />
      </div>

      <div className="py-3">
        <GameModeChips
          gameId={effectiveGameId}
          gameConfig={effectiveConfig}
          onPatchConfig={(nextConfig) => applySettings({ gameConfig: nextConfig })}
        />
      </div>

      {effectiveGameId !== 'investigation' && (
        <div className="space-y-2 py-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-textMuted">
            <Clock className="h-3.5 w-3.5 text-terracotta" />
            Таймер ходу
          </span>
          <div className="grid grid-cols-4 gap-1 rounded-xl border border-borderWarm bg-surface p-1">
            {TURN_TIMER_OPTIONS.map((option) => {
              const active = effectiveTurnTimerSec === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => applySettings({ turnTimerSec: option })}
                  className={cn(
                    'rounded-lg px-2 py-1.5 text-xs font-semibold transition active:scale-95',
                    active
                      ? 'bg-terracotta text-onAccent shadow-sm'
                      : 'text-textMuted hover:bg-canvas hover:text-textPrimary',
                  )}
                >
                  {formatTurnTimerLabel(option)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 pt-3">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border',
              effectiveIsPublic
                ? 'border-olive/35 bg-felt text-olive'
                : 'border-borderWarm bg-surface text-textMuted',
            )}
          >
            {effectiveIsPublic ? <Globe className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-textPrimary">
              {effectiveIsPublic ? 'Відкрита кімната' : 'Приватна кімната'}
            </p>
            <p className="truncate text-[11px] text-textMuted">
              {effectiveIsPublic ? 'Видна на головній сторінці' : 'Вхід лише за кодом'}
            </p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={effectiveIsPublic}
          aria-label="Відкрита кімната"
          onClick={() => applySettings({ isPublic: !effectiveIsPublic })}
          className={cn(
            'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors',
            effectiveIsPublic
              ? 'border-olive bg-olive'
              : 'border-borderWarm bg-surface',
          )}
        >
          <span
            className={cn(
              'pointer-events-none inline-block h-4 w-4 rounded-full bg-onAccent shadow-sm transition-transform',
              effectiveIsPublic ? 'translate-x-5' : 'translate-x-1 bg-textMuted/60',
            )}
          />
        </button>
      </div>
    </div>
  );
}
