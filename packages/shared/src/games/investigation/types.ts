import { z } from 'zod';
import type { GameResult, PlayerInfo } from '../../types';

export const INVESTIGATION_TARGET_SCORE_OPTIONS = [10, 20, 30, 0] as const;
export type InvestigationTargetScore = (typeof INVESTIGATION_TARGET_SCORE_OPTIONS)[number];

export const INVESTIGATION_CASE_TIMER_OPTIONS = [0, 180, 300, 600] as const;
export type InvestigationCaseTimerSec = (typeof INVESTIGATION_CASE_TIMER_OPTIONS)[number];

export const INVESTIGATION_DECK_MODES = ['default', 'custom', 'mixed'] as const;
export type InvestigationDeckMode = (typeof INVESTIGATION_DECK_MODES)[number];

export const INVESTIGATION_MAX_CUSTOM_CARDS = 60;

export const InvestigationCustomCardSchema = z.object({
  title: z.string().trim().min(1, 'Вкажіть назву справи').max(120, 'Назва занадто довга'),
  question: z.string().trim().min(1, 'Вкажіть умову справи').max(2000, 'Умова занадто довга'),
  answer: z.string().trim().min(1, 'Вкажіть розгадку справи').max(2000, 'Розгадка занадто довга'),
});

export type InvestigationCustomCardInput = z.infer<typeof InvestigationCustomCardSchema>;

export const INVESTIGATION_VERDICTS = ['yes', 'no', 'irrelevant', 'hot'] as const;
export type InvestigationVerdict = (typeof INVESTIGATION_VERDICTS)[number];

export type InvestigationPhase = 'investigating' | 'revealed';
export type InvestigationRevealReason = 'solved' | 'gave_up' | 'timeout';

export const INVESTIGATION_YES_POINTS = 0.5;
export const INVESTIGATION_SOLVE_POINTS = 1;

export const InvestigationConfigSchema = z
  .object({
    targetScore: z
      .union([z.literal(0), z.literal(10), z.literal(20), z.literal(30)])
      .default(30),
    caseTimerSec: z
      .union([z.literal(0), z.literal(180), z.literal(300), z.literal(600)])
      .default(0),
    deckMode: z.enum(INVESTIGATION_DECK_MODES).default('default'),
    customCards: z.array(InvestigationCustomCardSchema).max(INVESTIGATION_MAX_CUSTOM_CARDS).optional(),
    customCardsCount: z.number().int().min(0).max(INVESTIGATION_MAX_CUSTOM_CARDS).optional(),
  })
  .default({ targetScore: 30, caseTimerSec: 0, deckMode: 'default' });

export type InvestigationConfig = z.infer<typeof InvestigationConfigSchema>;

export interface InvestigationCard {
  id: string;
  title: string;
  question: string;
  answer: string;
}

export interface InvestigationQuestion {
  id: string;
  authorId: string;
  authorNickname: string;
  text: string;
  verdict: InvestigationVerdict | null;
  createdSeq: number;
}

export interface InvestigationPlayerState {
  id: string;
  nickname: string;
  avatarSeed: string;
  score: number;
  solvedCount: number;
  yesCount: number;
  active: boolean;
}

export interface InvestigationState {
  config: InvestigationConfig;
  players: Record<string, InvestigationPlayerState>;
  playerOrder: string[];
  activePlayerIds: string[];
  leaderId: string;
  nextLeaderId: string;
  phase: InvestigationPhase;
  revealReason: InvestigationRevealReason | null;
  solverId: string | null;
  caseNumber: number;
  currentCard: InvestigationCard;
  deckQueue: InvestigationCard[];
  usedCards: InvestigationCard[];
  questions: InvestigationQuestion[];
  questionSeq: number;
  result: GameResult | null;
}

export const InvestigationMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('ask_question'),
    text: z
      .string({ error: 'Запитання має бути текстом' })
      .trim()
      .min(1, 'Введіть текст запитання')
      .max(240, 'Запитання може містити щонайбільше 240 символів'),
  }),
  z.object({
    type: z.literal('answer_question'),
    questionId: z.string().min(1).max(128),
    verdict: z.enum(INVESTIGATION_VERDICTS),
  }),
  z.object({
    type: z.literal('award_clue'),
    playerId: z.string().min(1).max(128),
    delta: z.union([z.literal(0.5), z.literal(-0.5)]),
  }),
  z.object({
    type: z.literal('mark_solved'),
    solverId: z.string().min(1).max(128),
  }),
  z.object({
    type: z.literal('give_up'),
  }),
  z.object({
    type: z.literal('replace_card'),
  }),
  z.object({
    type: z.literal('next_case'),
  }),
  z.object({
    type: z.literal('finish_game'),
  }),
]);

export type InvestigationMove = z.infer<typeof InvestigationMoveSchema>;

export interface InvestigationCardView {
  id: string;
  title: string;
  question: string;
  answer: string | null;
}

export interface InvestigationPlayerView extends PlayerInfo {
  score: number;
  solvedCount: number;
  yesCount: number;
  active: boolean;
  isLeader: boolean;
  isNextLeader: boolean;
}

export interface InvestigationView {
  config: InvestigationConfig;
  phase: InvestigationPhase;
  revealReason: InvestigationRevealReason | null;
  caseNumber: number;
  remainingCards: number;
  totalCards: number;
  leaderId: string;
  nextLeaderId: string;
  solverId: string | null;
  isMeLeader: boolean;
  isMeNextLeader: boolean;
  card: InvestigationCardView;
  questions: InvestigationQuestion[];
  players: InvestigationPlayerView[];
  result: GameResult | null;
}
