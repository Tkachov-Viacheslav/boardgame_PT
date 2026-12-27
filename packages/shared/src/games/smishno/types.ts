import { z } from 'zod';
import type { GameResult } from '../../types';

export const SMISHNO_MODES = ['classic', 'fortune'] as const;
export type SmishnoMode = (typeof SMISHNO_MODES)[number];

export const SMISHNO_END_MODES = ['all_black', 'target_score', 'black_limit'] as const;
export type SmishnoEndMode = (typeof SMISHNO_END_MODES)[number];

export const SMISHNO_TARGET_SCORE_OPTIONS = [10, 20, 30] as const;
export type SmishnoTargetScore = (typeof SMISHNO_TARGET_SCORE_OPTIONS)[number];

export const SMISHNO_BLACK_LIMIT_OPTIONS = [10, 15, 20, 30] as const;
export type SmishnoBlackLimit = (typeof SMISHNO_BLACK_LIMIT_OPTIONS)[number];

export const SMISHNO_HAND_SIZE = 5;
export const SMISHNO_HOST_SUBMIT_MAX_PLAYERS = 5;
export const SMISHNO_FORTUNE_DRAW_COUNT = 3;
export const SMISHNO_MAX_QUESTION_LEN = 140;

export const SmishnoConfigSchema = z
  .object({
    mode: z.enum(SMISHNO_MODES).default('classic'),
    endMode: z.enum(SMISHNO_END_MODES).default('all_black'),
    targetScore: z.number().int().min(1).max(50).default(10),
    blackCardLimit: z.number().int().min(1).max(500).default(15),
  })
  .default({
    mode: 'classic',
    endMode: 'all_black',
    targetScore: 10,
    blackCardLimit: 15,
  });

export type SmishnoConfig = z.infer<typeof SmishnoConfigSchema>;

export const SmishnoMoveSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('roll_dice') }),
  z.object({ type: z.literal('draw_black') }),
  z.object({
    type: z.literal('submit_white'),
    cardId: z
      .string()
      .min(1, 'Оберіть білу картку')
      .max(128, 'Некоректний ідентифікатор картки'),
  }),
  z.object({
    type: z.literal('reveal_entry'),
    entryId: z
      .string()
      .min(1, 'Не вказано картку для відкриття')
      .max(128, 'Некоректний ідентифікатор запису'),
  }),
  z.object({
    type: z.literal('cast_vote'),
    entryId: z
      .string()
      .min(1, 'Оберіть варіант для голосування')
      .max(128, 'Некоректний ідентифікатор запису'),
  }),
  z.object({ type: z.literal('next_round') }),
  z.object({
    type: z.literal('fortune_ask'),
    question: z
      .string()
      .trim()
      .min(1, 'Введіть питання для гадання')
      .max(SMISHNO_MAX_QUESTION_LEN, 'Питання занадто довге (до 140 символів)'),
  }),
  z.object({ type: z.literal('fortune_draw') }),
  z.object({ type: z.literal('fortune_next') }),
  z.object({ type: z.literal('fortune_finish') }),
]);

export type SmishnoMove = z.infer<typeof SmishnoMoveSchema>;

export interface SmishnoCard {
  id: string;
  text: string;
}

export type SmishnoPhase =
  | 'dice_roll'
  | 'draw_black'
  | 'submitting'
  | 'revealing'
  | 'voting'
  | 'round_result'
  | 'fortune_ask'
  | 'fortune_draw'
  | 'fortune_revealed'
  | 'finished';

export interface SmishnoPlayerState {
  id: string;
  nickname: string;
  avatarSeed: string;
  hand: SmishnoCard[];
  score: number;
  wonBlackCards: SmishnoCard[];
  removed: boolean;
}

export interface SmishnoTableEntry {
  entryId: string;
  authorId: string;
  card: SmishnoCard;
  revealed: boolean;
}

export interface SmishnoFortuneRecord {
  id: string;
  playerId: string;
  nickname: string;
  question: string;
  cards: SmishnoCard[];
}

export interface SmishnoRoundEntrySummary {
  entryId: string;
  authorId: string;
  authorNickname: string;
  card: SmishnoCard;
  voteCount: number;
}

export interface SmishnoRoundSummary {
  roundNumber: number;
  blackCard: SmishnoCard;
  winnerId: string;
  winnerNickname: string;
  winnerEntryId: string;
  resolutionUk: string;
  entries: SmishnoRoundEntrySummary[];
}

export type SmishnoDicePair = [number, number];

export interface SmishnoState {
  rngSeed: number;
  config: SmishnoConfig;
  phase: SmishnoPhase;
  roundNumber: number;
  players: SmishnoPlayerState[];
  hostPlayerId: string | null;
  blackDeck: SmishnoCard[];
  whiteDeck: SmishnoCard[];
  whiteDiscard: SmishnoCard[];
  currentBlackCard: SmishnoCard | null;
  diceRound: number;
  diceContenders: string[];
  diceRolls: Record<string, SmishnoDicePair | null>;
  previousDiceRolls: Record<string, SmishnoDicePair | null> | null;
  diceNoticeUk: string | null;
  submittingPlayerIds: string[];
  submissions: Record<string, SmishnoCard>;
  tableEntries: SmishnoTableEntry[];
  focusedEntryId: string | null;
  voteRound: number;
  votingCandidates: string[];
  votes: Record<string, string>;
  previousVoteCounts: Record<string, number> | null;
  voteNoticeUk: string | null;
  lastRoundSummary: SmishnoRoundSummary | null;
  fortunePlayerId: string | null;
  fortuneQuestion: string | null;
  fortuneDrawnCards: SmishnoCard[];
  fortuneHistory: SmishnoFortuneRecord[];
  result: GameResult | null;
}

export interface SmishnoPlayerView {
  id: string;
  nickname: string;
  avatarSeed: string;
  score: number;
  removed: boolean;
  isHost: boolean;
  diceRoll: SmishnoDicePair | null;
  isDiceContender: boolean;
  hasSubmitted: boolean;
  needsToSubmit: boolean;
  hasVoted: boolean;
  needsToVote: boolean;
}

export interface SmishnoTableEntryView {
  entryId: string;
  revealed: boolean;
  card: SmishnoCard | null;
  authorId: string | null;
  authorNickname: string | null;
  isMine: boolean;
  isCandidate: boolean;
  voteCount: number | null;
  isWinner: boolean;
}

export interface SmishnoView {
  mode: SmishnoMode;
  endMode: SmishnoEndMode;
  targetScore: number | null;
  phase: SmishnoPhase;
  roundNumber: number;
  hostPlayerId: string | null;
  hostParticipatesInSubmit: boolean;
  players: SmishnoPlayerView[];
  blackDeckRemaining: number;
  whiteDeckRemaining: number;
  currentBlackCard: SmishnoCard | null;
  diceRound: number;
  diceNoticeUk: string | null;
  previousDiceRolls: Record<string, SmishnoDicePair | null> | null;
  tableEntries: SmishnoTableEntryView[];
  focusedEntryId: string | null;
  voteRound: number;
  voteNoticeUk: string | null;
  previousVoteCounts: Record<string, number> | null;
  lastRoundSummary: SmishnoRoundSummary | null;
  myHand: SmishnoCard[];
  mySubmittedCardId: string | null;
  myVotedEntryId: string | null;
  fortunePlayerId: string | null;
  fortuneQuestion: string | null;
  fortuneDrawnCards: SmishnoCard[];
  fortuneHistory: SmishnoFortuneRecord[];
  canRollDice: boolean;
  canDrawBlack: boolean;
  canSubmitWhite: boolean;
  canRevealEntry: boolean;
  canCastVote: boolean;
  canNextRound: boolean;
  canFortuneAsk: boolean;
  canFortuneDraw: boolean;
  canFortuneNext: boolean;
  canFortuneFinish: boolean;
  result: GameResult | null;
}
