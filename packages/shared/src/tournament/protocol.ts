import { z } from 'zod';
import {
  AuthTokenSchema,
  EmptyEventObjectSchema,
  MovePayloadSchema,
  NicknameSchema,
  ParticipantRoleSchema,
  RespondDrawPayloadSchema,
  SessionTokenSchema,
  TurnTimerOptionSchema,
  createRequiredIdSchema,
  createSixCharCodeSchema,
  type MovePayload,
} from '../protocol-common';
import {
  TOURNAMENT_GAME_IDS,
  type TournamentBestOf,
  type TournamentGameId,
  type TournamentStateView,
} from './types';
import type { TurnTimerOption } from '../types';

export const TournamentCodeSchema = createSixCharCodeSchema('турніру', 'Код турніру');

export const TournamentGameIdSchema = z.enum(TOURNAMENT_GAME_IDS, {
  errorMap: () => ({ message: 'Ця гра не підтримує турнірний режим 1 на 1' }),
});

export const TournamentBestOfSchema = z.union([z.literal(1), z.literal(3), z.literal(5)], {
  errorMap: () => ({ message: 'Оберіть коректний формат серії (Bo1, Bo3 або Bo5)' }),
});

export const TournamentCreatePayloadSchema = z.object({
  nickname: NicknameSchema,
  gameId: TournamentGameIdSchema,
  bestOf: TournamentBestOfSchema.default(1),
  turnTimerSec: TurnTimerOptionSchema,
  gameConfig: z.unknown().optional(),
  hostRole: ParticipantRoleSchema.default('player'),
  sessionToken: SessionTokenSchema.optional(),
  authToken: AuthTokenSchema.optional(),
});
export type TournamentCreatePayload = z.input<typeof TournamentCreatePayloadSchema>;
export type TournamentCreateParsed = z.output<typeof TournamentCreatePayloadSchema>;

export const TournamentJoinPayloadSchema = z.object({
  code: TournamentCodeSchema,
  nickname: NicknameSchema.optional(),
  sessionToken: SessionTokenSchema.optional(),
  authToken: AuthTokenSchema.optional(),
  preferredRole: ParticipantRoleSchema.optional(),
});
export type TournamentJoinPayload = z.infer<typeof TournamentJoinPayloadSchema>;

export const TournamentLeavePayloadSchema = EmptyEventObjectSchema;
export type TournamentLeavePayload = z.input<typeof TournamentLeavePayloadSchema>;

export const TournamentStartPayloadSchema = EmptyEventObjectSchema;
export type TournamentStartPayload = z.input<typeof TournamentStartPayloadSchema>;

export const TournamentStartNextStagePayloadSchema = EmptyEventObjectSchema;
export type TournamentStartNextStagePayload = z.input<
  typeof TournamentStartNextStagePayloadSchema
>;

export const TournamentRestartPayloadSchema = EmptyEventObjectSchema;
export type TournamentRestartPayload = z.input<typeof TournamentRestartPayloadSchema>;

export interface TournamentUpdateSettingsPayload {
  gameId?: TournamentGameId;
  bestOf?: TournamentBestOf;
  turnTimerSec?: TurnTimerOption;
  gameConfig?: unknown;
}

export const TournamentUpdateSettingsPayloadSchema: z.ZodType<
  TournamentUpdateSettingsPayload,
  z.ZodTypeDef,
  unknown
> = z.object({
  gameId: TournamentGameIdSchema.optional(),
  bestOf: TournamentBestOfSchema.optional(),
  turnTimerSec: TurnTimerOptionSchema.optional(),
  gameConfig: z.unknown().optional(),
});

export const TournamentSetRolePayloadSchema = z.object({
  targetPlayerId: createRequiredIdSchema('Не вказано учасника'),
  role: ParticipantRoleSchema,
});
export type TournamentSetRolePayload = z.infer<typeof TournamentSetRolePayloadSchema>;

export const TournamentKickParticipantPayloadSchema = z.object({
  targetPlayerId: createRequiredIdSchema('Не вказано учасника для виключення'),
});
export type TournamentKickParticipantPayload = z.infer<
  typeof TournamentKickParticipantPayloadSchema
>;

export const TournamentUpdateNicknamePayloadSchema = z.object({
  nickname: NicknameSchema,
});
export type TournamentUpdateNicknamePayload = z.infer<
  typeof TournamentUpdateNicknamePayloadSchema
>;

export const TournamentWatchMatchPayloadSchema = z.object({
  matchId: z.string().trim().min(1).max(32).nullable(),
});
export type TournamentWatchMatchPayload = z.infer<typeof TournamentWatchMatchPayloadSchema>;

export type TournamentMovePayload = MovePayload;

export const TournamentMovePayloadSchema = MovePayloadSchema;

export const TournamentResignPayloadSchema = EmptyEventObjectSchema;
export type TournamentResignPayload = z.input<typeof TournamentResignPayloadSchema>;

export const TournamentOfferDrawPayloadSchema = EmptyEventObjectSchema;
export type TournamentOfferDrawPayload = z.input<typeof TournamentOfferDrawPayloadSchema>;

export const TournamentRespondDrawPayloadSchema = RespondDrawPayloadSchema;
export type TournamentRespondDrawPayload = z.infer<typeof TournamentRespondDrawPayloadSchema>;

export const TournamentHostForfeitMatchPayloadSchema = z.object({
  matchId: createRequiredIdSchema('Не вказано матч', 32),
  winnerId: createRequiredIdSchema('Не вказано переможця'),
});
export type TournamentHostForfeitMatchPayload = z.infer<
  typeof TournamentHostForfeitMatchPayloadSchema
>;

export interface TournamentSessionAckData {
  code: string;
  playerId: string;
  sessionToken: string;
  state?: TournamentStateView;
}
