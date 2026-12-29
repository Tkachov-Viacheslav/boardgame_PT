'use client';

import type { GameId } from '@boardgame/shared';
import {
  BinaryModeSelector,
  MemoryModeSelector,
  RoundsInputSelector,
  TetrisModeSelector,
  YahtzeeModeSelector,
} from './BoardAndDiceModeSelectors';
import {
  DurakModeSelector,
  InvestigationModeSelector,
  SmishnoModeSelector,
  UnoModeSelector,
} from './CardAndPartyModeSelectors';
import { CitiesModeSelector } from './CitiesModeSelector';
import { CodenamesModeSelector } from './CodenamesModeSelector';
import type { ModeOptionsState } from './modeOptions';

export function GameModeSelectors({
  gameId,
  opts,
  onPatch,
}: {
  gameId: GameId;
  opts: ModeOptionsState;
  onPatch: (patch: Partial<ModeOptionsState>) => void;
}): React.JSX.Element | null {
  switch (gameId) {
    case 'checkers':
      return (
        <BinaryModeSelector
          title="Режим гри"
          leftLabel="Класичні"
          rightLabel="Піддавки"
          isRightActive={opts.giveaway}
          onSelectLeft={() => onPatch({ giveaway: false })}
          onSelectRight={() => onPatch({ giveaway: true })}
        />
      );
    case 'chess':
      return (
        <BinaryModeSelector
          title="Режим шахів"
          leftLabel="Класичні 8×8"
          rightLabel="Совині 16×16"
          isRightActive={opts.chessVariant === 'owl'}
          onSelectLeft={() => onPatch({ chessVariant: 'classic' })}
          onSelectRight={() => onPatch({ chessVariant: 'owl' })}
        />
      );
    case 'backgammon':
      return (
        <BinaryModeSelector
          title="Різновид нардів"
          leftLabel="Короткі"
          rightLabel="Довгі"
          isRightActive={opts.backgammonVariant === 'long'}
          onSelectLeft={() => onPatch({ backgammonVariant: 'short' })}
          onSelectRight={() => onPatch({ backgammonVariant: 'long' })}
        />
      );
    case 'tictactoe':
      return (
        <BinaryModeSelector
          title="Режим поля"
          leftLabel="Класичні 3×3"
          rightLabel="5 в ряд (15×15)"
          isRightActive={opts.tictactoeVariant === 'gomoku'}
          onSelectLeft={() => onPatch({ tictactoeVariant: 'classic' })}
          onSelectRight={() => onPatch({ tictactoeVariant: 'gomoku' })}
        />
      );
    case 'reversi':
      return (
        <BinaryModeSelector
          title="Режим гри"
          leftLabel="Класичне"
          rightLabel="Антиреверсі"
          isRightActive={opts.reversiAnti}
          onSelectLeft={() => onPatch({ reversiAnti: false })}
          onSelectRight={() => onPatch({ reversiAnti: true })}
        />
      );
    case 'corners':
      return (
        <BinaryModeSelector
          title="Режим гри"
          leftLabel="Класичні"
          rightLabel="З діагоналями"
          isRightActive={opts.cornersDiagonal}
          onSelectLeft={() => onPatch({ cornersDiagonal: false })}
          onSelectRight={() => onPatch({ cornersDiagonal: true })}
        />
      );
    case 'durak':
      return <DurakModeSelector opts={opts} onPatch={onPatch} />;
    case 'uno':
      return <UnoModeSelector opts={opts} onPatch={onPatch} />;
    case 'smishno':
      return <SmishnoModeSelector opts={opts} onPatch={onPatch} />;
    case 'investigation':
      return <InvestigationModeSelector opts={opts} onPatch={onPatch} />;
    case 'roulette':
      return (
        <RoundsInputSelector
          presets={[5, 10, 20]}
          rounds={opts.rouletteRounds}
          isCustom={opts.customRouletteRounds}
          onSelectPreset={(value) => onPatch({ rouletteRounds: value, customRouletteRounds: false })}
          onEnableCustom={() => onPatch({ customRouletteRounds: true })}
          onChangeCustom={(value) => onPatch({ rouletteRounds: value })}
        />
      );
    case 'memory':
      return <MemoryModeSelector opts={opts} onPatch={onPatch} />;
    case 'yahtzee':
      return <YahtzeeModeSelector opts={opts} onPatch={onPatch} />;
    case 'tetris':
      return <TetrisModeSelector opts={opts} onPatch={onPatch} />;
    case 'cities':
      return <CitiesModeSelector opts={opts} onPatch={onPatch} />;
    case 'codenames':
      return <CodenamesModeSelector opts={opts} onPatch={onPatch} />;
    default:
      return null;
  }
}
