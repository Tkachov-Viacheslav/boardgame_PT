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
  OptionChip,
  asConfigRecord,
} from '@/components/shared/game-config';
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
}: LobbySettingsPanelProps): JSX.Element {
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
    <div className="space-y-3 rounded-2xl border border-borderWarm bg-canvas/75 px-4 py-3.5">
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

      <GameModeChips
        gameId={effectiveGameId}
        gameConfig={effectiveConfig}
        onPatchConfig={(nextConfig) => applySettings({ gameConfig: nextConfig })}
      />

      {effectiveGameId !== 'investigation' && (
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-textMuted">
            <Clock className="h-3.5 w-3.5" />
            Таймер:
          </span>
          {TURN_TIMER_OPTIONS.map((option) => (
            <OptionChip
              key={option}
              active={effectiveTurnTimerSec === option}
              tone="terracotta"
              label={formatTurnTimerLabel(option)}
              onClick={() => applySettings({ turnTimerSec: option })}
            />
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-borderWarm/70 pt-2.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-textMuted">
          {effectiveIsPublic ? (
            <Globe className="h-3.5 w-3.5 text-olive" />
          ) : (
            <Lock className="h-3.5 w-3.5" />
          )}
          {effectiveIsPublic
            ? 'Відкрита кімната (видна на головній)'
            : 'Приватна кімната (лише за кодом)'}
        </span>
        <OptionChip
          active={effectiveIsPublic}
          tone="olive"
          label={effectiveIsPublic ? 'Відкрита' : 'Зробити відкритою'}
          onClick={() => applySettings({ isPublic: !effectiveIsPublic })}
        />
      </div>
    </div>
  );
}
