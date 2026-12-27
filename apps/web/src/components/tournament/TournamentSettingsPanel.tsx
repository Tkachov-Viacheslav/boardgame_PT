'use client';

import { useEffect, useRef, useState } from 'react';
import { Clock, SlidersHorizontal } from 'lucide-react';
import {
  TOURNAMENT_BEST_OF_OPTIONS,
  TOURNAMENT_GAME_IDS,
  TURN_TIMER_OPTIONS,
  type AckResponse,
  type TournamentBestOf,
  type TournamentGameId,
  type TournamentUpdateSettingsPayload,
  type TurnTimerOption,
} from '@boardgame/shared';
import {
  GameModeChips,
  GameSelector,
  OptionChip,
  asConfigRecord,
} from '@/components/shared/game-config';
import { formatTournamentBestOfUk, formatTurnTimerLabel } from '@/lib/gameCatalog';

export interface TournamentSettingsPanelProps {
  gameId: TournamentGameId;
  bestOf: TournamentBestOf;
  turnTimerSec: TurnTimerOption;
  gameConfig: unknown;
  onUpdateSettings: (payload: TournamentUpdateSettingsPayload) => Promise<AckResponse>;
}

interface PendingTournamentSettings {
  gameId?: TournamentGameId;
  bestOf?: TournamentBestOf;
  turnTimerSec?: TurnTimerOption;
  configPatch?: Record<string, unknown>;
}

export function TournamentSettingsPanel({
  gameId,
  bestOf,
  turnTimerSec,
  gameConfig,
  onUpdateSettings,
}: TournamentSettingsPanelProps): React.JSX.Element {
  const [pending, setPending] = useState<PendingTournamentSettings>({});
  const requestSeqRef = useRef<number>(0);

  useEffect(() => {
    setPending({});
  }, [gameId, bestOf, turnTimerSec, gameConfig]);

  const effectiveGameId = pending.gameId ?? gameId;
  const effectiveBestOf = pending.bestOf ?? bestOf;
  const effectiveTurnTimerSec = pending.turnTimerSec ?? turnTimerSec;
  const effectiveConfig =
    pending.gameId !== undefined && pending.gameId !== gameId
      ? (pending.configPatch ?? {})
      : { ...asConfigRecord(gameConfig), ...pending.configPatch };

  const applySettings = (payload: TournamentUpdateSettingsPayload): void => {
    requestSeqRef.current += 1;
    const seq = requestSeqRef.current;

    setPending((prev) => {
      if (payload.gameId !== undefined && payload.gameId !== gameId) {
        return {
          ...prev,
          gameId: payload.gameId,
          configPatch:
            payload.gameConfig && typeof payload.gameConfig === 'object'
              ? (payload.gameConfig as Record<string, unknown>)
              : undefined,
        };
      }
      return {
        ...prev,
        ...(payload.bestOf !== undefined ? { bestOf: payload.bestOf } : {}),
        ...(payload.turnTimerSec !== undefined ? { turnTimerSec: payload.turnTimerSec } : {}),
        ...(payload.gameConfig !== undefined && typeof payload.gameConfig === 'object'
          ? {
              configPatch: {
                ...prev.configPatch,
                ...(payload.gameConfig as Record<string, unknown>),
              },
            }
          : {}),
      };
    });

    void onUpdateSettings(payload).then((ack) => {
      if (!ack.ok && requestSeqRef.current === seq) {
        setPending({});
      }
    });
  };

  return (
    <div className="rounded-3xl border border-borderWarm bg-surface p-5 shadow-sm">
      <div className="mb-3 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-textMuted">
        <SlidersHorizontal className="h-3.5 w-3.5 text-terracotta" />
        <span>Налаштування турніру</span>
      </div>

      <div className="space-y-3 rounded-2xl border border-borderWarm bg-canvas/75 px-4 py-3.5">
        <GameSelector
          gameId={effectiveGameId}
          allowedGames={TOURNAMENT_GAME_IDS}
          label="Гра турніру:"
          onSelectGame={(nextGameId) =>
            applySettings({ gameId: nextGameId as TournamentGameId })
          }
        />

        <GameModeChips
          gameId={effectiveGameId}
          gameConfig={effectiveConfig}
          tournamentMode
          onPatchConfig={(nextConfig) =>
            applySettings({ gameConfig: { ...effectiveConfig, ...nextConfig } })
          }
        />

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="text-xs font-semibold text-textMuted">Формат:</span>
          {TOURNAMENT_BEST_OF_OPTIONS.map((bo) => (
            <OptionChip
              key={bo}
              active={effectiveBestOf === bo}
              tone="terracotta"
              label={formatTournamentBestOfUk(bo)}
              onClick={() => applySettings({ bestOf: bo })}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-textMuted">
            <Clock className="h-3.5 w-3.5" />
            Таймер:
          </span>
          {TURN_TIMER_OPTIONS.map((sec) => (
            <OptionChip
              key={sec}
              active={effectiveTurnTimerSec === sec}
              tone="olive"
              label={formatTurnTimerLabel(sec)}
              onClick={() => applySettings({ turnTimerSec: sec })}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
