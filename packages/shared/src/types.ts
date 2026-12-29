import type {
  BotDecisionContext,
  BotDifficulty,
  BotMatchMemory,
  BotTurnAction,
} from './bot-types';

export const GAME_IDS = [
  'checkers',
  'durak',
  'battleship',
  'chess',
  'uno',
  'domino',
  'memory',
  'backgammon',
  'roulette',
  'smishno',
  'investigation',
  'tictactoe',
  'mathblitz',
  'yahtzee',
  'reversi',
  'corners',
  'tetris',
  'cities',
  'codenames',
] as const;
export type GameId = (typeof GAME_IDS)[number];

export const TURN_TIMER_OPTIONS = [0, 30, 60, 90] as const;
export type TurnTimerOption = (typeof TURN_TIMER_OPTIONS)[number];

export const PARTICIPANT_ROLES = ['player', 'spectator'] as const;
export type ParticipantRole = (typeof PARTICIPANT_ROLES)[number];

export const STICKER_PACK_IDS = ['owls', 'beaver', 'horse', 'royal-owl', 'cat', 'capybara', 'loon'] as const;
export type StickerPackId = (typeof STICKER_PACK_IDS)[number];

export const OWL_REACTION_IDS = [
  '👏',
  '🔥',
  '😄',
  '😮',
  '😢',
  '👍',
  '🧙',
  '☕',
  '🍳',
  '🔍',
  '🎧',
  '👑',
  'owls:book',
  'owls:tablet',
  'owls:crossbow',
  'owls:cloak-chill',
] as const;

export const BEAVER_REACTION_IDS = [
  'beaver:stop',
  'beaver:hype',
  'beaver:tactics',
  'beaver:gg',
  'beaver:luck',
  'beaver:oops',
] as const;

export const HORSE_REACTION_IDS = [
  'horse:chill',
  'horse:overheat',
  'horse:gg',
  'horse:pokerface',
  'horse:judging',
  'horse:tea',
] as const;

export const ROYAL_OWL_REACTION_IDS = [
  'royal-owl:bullseye',
  'royal-owl:aim',
  'royal-owl:throne',
  'royal-owl:decree',
  'royal-owl:laugh',
  'royal-owl:shock',
  'royal-owl:freeze',
  'royal-owl:frost-calm',
] as const;

export const CAT_REACTION_IDS = [
  'cat:gg',
  'cat:focus',
  'cat:shock',
  'cat:smug',
  'cat:nap',
  'cat:hiss',
] as const;

export const CAPYBARA_REACTION_IDS = [
  'capybara:chill',
  'capybara:gg',
  'capybara:think',
  'capybara:shock',
  'capybara:tea',
  'capybara:sleep',
] as const;

export const LOON_REACTION_IDS = [
  'loon:focus',
  'loon:gg',
  'loon:bluff',
  'loon:shock',
  'loon:laugh',
  'loon:chill',
] as const;

export const REACTION_EMOJIS = [
  ...OWL_REACTION_IDS,
  ...BEAVER_REACTION_IDS,
  ...HORSE_REACTION_IDS,
  ...ROYAL_OWL_REACTION_IDS,
  ...CAT_REACTION_IDS,
  ...CAPYBARA_REACTION_IDS,
  ...LOON_REACTION_IDS,
] as const;
export type ReactionEmoji = (typeof REACTION_EMOJIS)[number];

export const ROOM_STATUSES = ['lobby', 'playing', 'finished'] as const;
export type RoomStatus = (typeof ROOM_STATUSES)[number];

export interface PlayerInfo {
  id: string;
  nickname: string;
  avatarSeed: string;
}

export interface ParticipantView {
  id: string;
  nickname: string;
  avatarSeed: string;
  avatarUrl?: string | null;
  userId?: string | null;
  role: ParticipantRole;
  isHost: boolean;
  isConnected: boolean;
  isBot?: boolean;
  botDifficulty?: BotDifficulty;
  seatIndex: number | null;
  teamIndex?: 0 | 1 | null;
  wantsNextGame?: boolean;
  wins?: number;
}

export interface RoomTimerView {
  enabled: boolean;
  durationMs: number;
  remainingMs: number;
  endsAtServerMs: number | null;
  paused: boolean;
  targetPlayerId: string | null;
  serverNowMs: number;
}

export interface GameResult {
  status: 'win' | 'draw';
  winnerId?: string;
  loserId?: string;
  reasonUk: string;
}

export interface GameMeta {
  id: GameId;
  titleUk: string;
  descriptionUk: string;
  minPlayers: number;
  maxPlayers: number;
}

export type MoveValidation =
  | { valid: true }
  | { valid: false; reasonUk: string };

export type RngFn = () => number;

export interface ValidationIssue {
  readonly path: PropertyKey[];
  readonly message: string;
}

export interface ValidationErrorLike {
  readonly issues: ValidationIssue[];
}

export type SafeValidationResult<TOutput> =
  | { success: true; data: TOutput }
  | { success: false; error: ValidationErrorLike };

export interface ValidationSchema<TOutput> {
  parse(data: unknown): TOutput;
  safeParse(data: unknown): SafeValidationResult<TOutput>;
}

export interface TimeoutOrSkipOutcome<TState> {
  nextState: TState;
  noticeUk: string;
}

export interface PlayerRemovedOutcome<TState> {
  nextState: TState;
  noticeUk?: string;
}

export interface PlayerAddedOutcome<TState> {
  nextState: TState;
  noticeUk?: string;
}

export interface GamePlugin<
  TConfig = unknown,
  TState = unknown,
  TMove = unknown,
  TView = unknown,
> {
  readonly meta: GameMeta;
  readonly configSchema: ValidationSchema<TConfig>;
  readonly moveSchema: ValidationSchema<TMove>;
  readonly supportsBots?: boolean;
  getMinPlayers?(config: TConfig): number;
  sanitizeConfigForClient?(config: TConfig): unknown;
  onMatchEndedConfig?(config: TConfig, lastState?: TState): TConfig;
  createInitialState(players: PlayerInfo[], config: TConfig, rng?: RngFn): TState;
  getTransitionDelayMs?(previousState: TState, nextState: TState): number;
  getTimerDurationMs?(
    config: TConfig,
    state: TState,
    defaultTurnTimerSec: TurnTimerOption,
  ): number;
  shouldPreserveTimer?(previousState: TState, nextState: TState): boolean;
  getTimerTargetPlayerId(state: TState): string | null;
  getBotActionablePlayerIds?(state: TState): string[];
  getBotActionKey?(state: TState, botId: string): string;
  chooseBotMove?(context: BotDecisionContext<TState>): BotTurnAction<TMove> | null;
  observeStateForBot?(
    previousState: TState | null,
    nextState: TState,
    memory: BotMatchMemory,
  ): void;
  evaluateDrawOfferForBot?(
    state: TState,
    botId: string,
    difficulty: BotDifficulty,
  ): boolean;
  validateMove(state: TState, playerId: string, move: TMove): MoveValidation;
  applyMove(state: TState, playerId: string, move: TMove): TState;
  applyTimeoutOrSkip(state: TState, targetPlayerId: string): TimeoutOrSkipOutcome<TState>;
  handlePlayerRemoved(state: TState, playerId: string): PlayerRemovedOutcome<TState>;
  handlePlayerAdded?(state: TState, player: PlayerInfo): PlayerAddedOutcome<TState>;
  getView(state: TState, viewerId: string, role: ParticipantRole): TView;
  getResult(state: TState): GameResult | null;
}

export interface RoomSelfView {
  id: string;
  role: ParticipantRole;
  isHost: boolean;
}

export interface DrawOfferView {
  fromPlayerId: string;
  fromNickname: string;
  acceptedByIds: string[];
  requiredCount: number;
}

export interface RematchOfferView {
  fromPlayerId: string;
  fromNickname: string;
  acceptedByIds: string[];
  requiredCount: number;
}

export interface PublicRoomSummary {
  code: string;
  gameId: GameId;
  hostNickname: string;
  playerCount: number;
  maxPlayers: number;
  turnTimerSec: TurnTimerOption;
  gameConfig: unknown;
}

export interface RoomStateView<TView = unknown> {
  code: string;
  gameId: GameId;
  status: RoomStatus;
  turnTimerSec: TurnTimerOption;
  gameConfig: unknown;
  isPublic?: boolean;
  allowMidGameJoin?: boolean;
  isPaused: boolean;
  hostId: string;
  me: RoomSelfView;
  participants: ParticipantView[];
  timer: RoomTimerView;
  gameView: TView | null;
  result: GameResult | null;
  drawOffer?: DrawOfferView | null;
  rematchOffer?: RematchOfferView | null;
}
