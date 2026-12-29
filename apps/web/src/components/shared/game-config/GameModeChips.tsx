'use client';

import type { GameId } from '@boardgame/shared';
import {
  BinaryModeChips,
  MemoryModeChips,
  TetrisModeChips,
  YahtzeeModeChips,
} from './BoardAndDiceModeChips';
import { DurakModeChips, UnoModeChips } from './CardModeChips';
import { CitiesModeChips } from './CitiesModeChips';
import { CodenamesModeChips } from './CodenamesModeChips';
import { asConfigRecord, readBool } from './configHelpers';
import { InvestigationModeChips } from './InvestigationModeChips';
import { MathBlitzModeChips } from './MathBlitzModeChips';
import { RoundsCountChips } from './RoundsCountChips';
import { SmishnoModeChips } from './SmishnoModeChips';

export { asConfigRecord };

export interface GameModeChipsProps {
  gameId: GameId;
  gameConfig: unknown;
  tournamentMode?: boolean;
  onPatchConfig: (nextConfig: Record<string, unknown>) => void;
}

export function GameModeChips({
  gameId,
  gameConfig,
  tournamentMode = false,
  onPatchConfig,
}: GameModeChipsProps): React.JSX.Element | null {
  const cfg = asConfigRecord(gameConfig);

  switch (gameId) {
    case 'checkers':
      return (
        <BinaryModeChips
          isRightActive={readBool(cfg, 'giveaway')}
          leftLabel="Класичні"
          rightLabel="Піддавки"
          onSelectLeft={() => onPatchConfig({ giveaway: false })}
          onSelectRight={() => onPatchConfig({ giveaway: true })}
        />
      );
    case 'chess':
      return (
        <BinaryModeChips
          isRightActive={cfg.variant === 'owl'}
          leftLabel="Класичні 8×8"
          rightLabel="Совині 16×16"
          onSelectLeft={() => onPatchConfig({ variant: 'classic' })}
          onSelectRight={() => onPatchConfig({ variant: 'owl' })}
        />
      );
    case 'backgammon':
      return (
        <BinaryModeChips
          isRightActive={cfg.variant === 'long'}
          leftLabel="Короткі"
          rightLabel="Довгі"
          onSelectLeft={() => onPatchConfig({ variant: 'short' })}
          onSelectRight={() => onPatchConfig({ variant: 'long' })}
        />
      );
    case 'tictactoe':
      return (
        <BinaryModeChips
          isRightActive={cfg.variant === 'gomoku'}
          leftLabel="Класичні 3×3"
          rightLabel="5 в ряд (15×15)"
          onSelectLeft={() => onPatchConfig({ variant: 'classic' })}
          onSelectRight={() => onPatchConfig({ variant: 'gomoku' })}
        />
      );
    case 'reversi':
      return (
        <BinaryModeChips
          isRightActive={readBool(cfg, 'anti')}
          leftLabel="Класичне"
          rightLabel="Антиреверсі"
          onSelectLeft={() => onPatchConfig({ anti: false })}
          onSelectRight={() => onPatchConfig({ anti: true })}
        />
      );
    case 'corners':
      return (
        <BinaryModeChips
          isRightActive={readBool(cfg, 'diagonal')}
          leftLabel="Класичні"
          rightLabel="З діагоналями"
          onSelectLeft={() => onPatchConfig({ diagonal: false })}
          onSelectRight={() => onPatchConfig({ diagonal: true })}
        />
      );
    case 'smishno':
      return <SmishnoModeChips cfg={cfg} onPatchConfig={onPatchConfig} />;
    case 'investigation':
      return <InvestigationModeChips cfg={cfg} onPatchConfig={onPatchConfig} />;
    case 'durak':
      return (
        <DurakModeChips
          cfg={cfg}
          tournamentMode={tournamentMode}
          onPatchConfig={onPatchConfig}
        />
      );
    case 'uno':
      return <UnoModeChips cfg={cfg} onPatchConfig={onPatchConfig} />;
    case 'memory':
      return <MemoryModeChips cfg={cfg} onPatchConfig={onPatchConfig} />;
    case 'roulette': {
      const rounds = typeof cfg.rounds === 'number' ? cfg.rounds : 10;
      return (
        <RoundsCountChips
          rounds={rounds}
          onChange={(value) => onPatchConfig({ rounds: value })}
        />
      );
    }
    case 'mathblitz':
      return <MathBlitzModeChips cfg={cfg} onPatchConfig={onPatchConfig} />;
    case 'cities':
      return <CitiesModeChips cfg={cfg} onPatchConfig={onPatchConfig} />;
    case 'codenames':
      return <CodenamesModeChips cfg={cfg} onPatchConfig={onPatchConfig} />;
    case 'yahtzee':
      return <YahtzeeModeChips cfg={cfg} onPatchConfig={onPatchConfig} />;
    case 'tetris':
      return <TetrisModeChips cfg={cfg} onPatchConfig={onPatchConfig} />;
    default:
      return null;
  }
}
