import type {
  BackgammonVariant,
  ChessVariant,
  CitiesLivesOption,
  CitiesScope,
  CodenamesPackId,
  DiceGameMode,
  DurakCheatPenalty,
  DurakDeckSize,
  GameId,
  InvestigationCaseTimerSec,
  InvestigationTargetScore,
  MemoryBoardSize,
  SmishnoEndMode,
  SmishnoMode,
  TetrisMode,
  TetrisStartLevel,
  TicTacToeVariant,
  YahtzeeVariant,
} from '@boardgame/shared';

export interface ModeOptionsState {
  giveaway: boolean;
  chessVariant: ChessVariant;
  backgammonVariant: BackgammonVariant;
  transferable: boolean;
  deckSize: DurakDeckSize;
  teamMode: boolean;
  neighborsOnly: boolean;
  jokers: boolean;
  cheatMode: boolean;
  cheatPenalty: DurakCheatPenalty;
  stacking: boolean;
  sevenZero: boolean;
  drawUntilPlayable: boolean;
  jumpIn: boolean;
  rouletteRounds: number;
  customRouletteRounds: boolean;
  smishnoMode: SmishnoMode;
  smishnoEndMode: SmishnoEndMode;
  smishnoTargetScore: number;
  smishnoBlackLimit: number;
  investigationTargetScore: InvestigationTargetScore;
  investigationCaseTimerSec: InvestigationCaseTimerSec;
  memoryBoardSize: MemoryBoardSize;
  memoryComboBonus: boolean;
  tictactoeVariant: TicTacToeVariant;
  yahtzeeVariant: YahtzeeVariant;
  yahtzeeBonus: boolean;
  diceGameMode: DiceGameMode;
  kregRounds: number;
  customKregRounds: boolean;
  reversiAnti: boolean;
  cornersDiagonal: boolean;
  tetrisMode: TetrisMode;
  tetrisStartLevel: TetrisStartLevel;
  citiesScope: CitiesScope;
  citiesAllowSmall: boolean;
  citiesLives: CitiesLivesOption;
  codenamesPacks: CodenamesPackId[];
}

export const DEFAULT_MODE_OPTIONS: ModeOptionsState = {
  giveaway: false,
  chessVariant: 'classic',
  backgammonVariant: 'short',
  transferable: false,
  deckSize: 36,
  teamMode: false,
  neighborsOnly: false,
  jokers: false,
  cheatMode: false,
  cheatPenalty: 'return',
  stacking: true,
  sevenZero: false,
  drawUntilPlayable: false,
  jumpIn: false,
  rouletteRounds: 10,
  customRouletteRounds: false,
  smishnoMode: 'classic',
  smishnoEndMode: 'all_black',
  smishnoTargetScore: 10,
  smishnoBlackLimit: 15,
  investigationTargetScore: 30,
  investigationCaseTimerSec: 0,
  memoryBoardSize: '4x4',
  memoryComboBonus: true,
  tictactoeVariant: 'classic',
  yahtzeeVariant: 'classic',
  yahtzeeBonus: true,
  diceGameMode: 'yahtzee',
  kregRounds: 5,
  customKregRounds: false,
  reversiAnti: false,
  cornersDiagonal: false,
  tetrisMode: 'marathon',
  tetrisStartLevel: 1,
  citiesScope: 'world',
  citiesAllowSmall: true,
  citiesLives: 3,
  codenamesPacks: ['base'],
};

export function validateModeOptions(gameId: GameId, opts: ModeOptionsState): string | null {
  if (
    gameId === 'roulette' &&
    (!Number.isInteger(opts.rouletteRounds) || opts.rouletteRounds < 2 || opts.rouletteRounds > 50)
  ) {
    return 'Кількість раундів має бути цілим числом від 2 до 50';
  }
  if (
    gameId === 'yahtzee' &&
    opts.diceGameMode === 'kreg' &&
    (!Number.isInteger(opts.kregRounds) || opts.kregRounds < 2 || opts.kregRounds > 50)
  ) {
    return 'Кількість раундів Креґу має бути цілим числом від 2 до 50';
  }
  return null;
}

export function buildGameConfig(
  gameId: GameId,
  o: ModeOptionsState,
): Record<string, unknown> | undefined {
  switch (gameId) {
    case 'checkers':
      return { giveaway: o.giveaway };
    case 'chess':
      return { variant: o.chessVariant };
    case 'backgammon':
      return { variant: o.backgammonVariant };
    case 'tictactoe':
      return { variant: o.tictactoeVariant };
    case 'reversi':
      return { anti: o.reversiAnti };
    case 'corners':
      return { diagonal: o.cornersDiagonal };
    case 'tetris':
      return { mode: o.tetrisMode, startLevel: o.tetrisStartLevel };
    case 'cities':
      return {
        scope: o.citiesScope,
        allowSmallSettlements: o.citiesAllowSmall,
        lives: o.citiesLives,
      };
    case 'codenames':
      return {
        packs: o.codenamesPacks.length > 0 ? o.codenamesPacks : ['base'],
      };
    case 'yahtzee':
      return {
        gameMode: o.diceGameMode,
        ...(o.diceGameMode === 'kreg' ? { rounds: o.kregRounds } : {}),
        variant: o.yahtzeeVariant,
        yahtzeeBonus: o.yahtzeeBonus,
      };
    case 'smishno':
      return {
        mode: o.smishnoMode,
        endMode: o.smishnoEndMode,
        targetScore: o.smishnoTargetScore,
        blackCardLimit: o.smishnoBlackLimit,
      };
    case 'durak':
      return {
        transferable: o.transferable,
        deckSize: o.deckSize,
        teamMode: o.teamMode,
        neighborsOnly: o.neighborsOnly,
        jokers: o.deckSize === 52 ? o.jokers : false,
        cheatMode: o.cheatMode,
        cheatPenalty: o.cheatMode ? o.cheatPenalty : 'return',
      };
    case 'uno':
      return {
        stacking: o.stacking,
        sevenZero: o.sevenZero,
        drawUntilPlayable: o.drawUntilPlayable,
        jumpIn: o.jumpIn,
      };
    case 'roulette':
      return { rounds: o.rouletteRounds };
    case 'memory':
      return {
        boardSize: o.memoryBoardSize,
        comboBonus: o.memoryComboBonus,
      };
    case 'investigation':
      return {
        targetScore: o.investigationTargetScore,
        caseTimerSec: o.investigationCaseTimerSec,
      };
    default:
      return undefined;
  }
}
