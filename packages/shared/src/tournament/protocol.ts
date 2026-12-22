import { z } from 'zod';
import {
  TOURNAMENT_GAME_IDS,
  type TournamentBestOf,
  type TournamentGameId,
  type TournamentStateView,
} from './types';
import {
  PARTICIPANT_ROLES,
  type TurnTimerOption,
} from '../types';

const NicknameBaseSchema = z
  .string({ required_error: 'Введіть нікнейм', invalid_type_error: 'Нікнейм має бути рядком' })
  .trim()
  .min(1, 'Введіть нікнейм')
  .max(24, 'Нікнейм може містити щонайбільше 24 символи');

const TournamentCodeBaseSchema = z
  .string({
    required_error: 'Введіть код турніру',
    invalid_type_error: 'Код турніру має бути рядком',
  })
  .trim()
  .transform((val) => val.toUpperCase())
  .pipe(
    z
      .string()
      .length(6, 'Код турніру має містити рівно 6 символів')
      .regex(/^[A-Z0-9]{6}$/, 'Код турніру може містити лише латинські літери та цифри'),
  );

const TurnTimerBaseSchema = z.union(
  [z.literal(0), z.literal(30), z.literal(60), z.literal(90)],
  { errorMap: () => ({ message: 'Оберіть коректний таймер ходу (0, 30, 60 або 90 с)' }) },
);

const RoleBaseSchema = z.enum(PARTICIPANT_ROLES, {
  errorMap: () => ({ message: 'Некоректна роль учасника' }),
});

const SessionTokenBaseSchema = z
  .string({ invalid_type_error: 'Токен сесії має бути рядком' })
  .trim()
  .min(1, 'Токен сесії не може бути порожнім')
  .max(128, 'Токен сесії занадто довгий');

const AuthTokenBaseSchema = z
  .string({ invalid_type_error: 'Токен авторизації має бути рядком' })
  .trim()
  .min(1, 'Токен авторизації не може бути порожнім')
  .max(4096, 'Токен авторизації занадто довгий');

const EmptyObjSchema = z
  .object({}, { invalid_type_error: 'Очікувався обʼєкт параметрів' })
  .optional()
  .transform(() => ({}));

export const TournamentCodeSchema = TournamentCodeBaseSchema;

export const TournamentGameIdSchema = z.enum(TOURNAMENT_GAME_IDS, {
  errorMap: () => ({ message: 'Ця гра не підтримує турнірний режим 1 на 1' }),
});

export const TournamentBestOfSchema = z.union([z.literal(1), z.literal(3), z.literal(5)], {
  errorMap: () => ({ message: 'Оберіть коректний формат серії (Bo1, Bo3 або Bo5)' }),
});

export const TournamentCreatePayloadSchema = z.object({
  nickname: NicknameBaseSchema,
  gameId: TournamentGameIdSchema,
  bestOf: TournamentBestOfSchema.default(1),
  turnTimerSec: TurnTimerBaseSchema,
  gameConfig: z.unknown().optional(),
  hostRole: RoleBaseSchema.default('player'),
  sessionToken: SessionTokenBaseSchema.optional(),
  authToken: AuthTokenBaseSchema.optional(),
});
export type TournamentCreatePayload = z.input<typeof TournamentCreatePayloadSchema>;
export type TournamentCreateParsed = z.output<typeof TournamentCreatePayloadSchema>;

export const TournamentJoinPayloadSchema = z.object({
  code: TournamentCodeBaseSchema,
  nickname: NicknameBaseSchema.optional(),
  sessionToken: SessionTokenBaseSchema.optional(),
  authToken: AuthTokenBaseSchema.optional(),
  preferredRole: RoleBaseSchema.optional(),
});
export type TournamentJoinPayload = z.infer<typeof TournamentJoinPayloadSchema>;

export const TournamentLeavePayloadSchema = EmptyObjSchema;
export type TournamentLeavePayload = z.input<typeof TournamentLeavePayloadSchema>;

export const TournamentStartPayloadSchema = EmptyObjSchema;
export type TournamentStartPayload = z.input<typeof TournamentStartPayloadSchema>;

export const TournamentStartNextStagePayloadSchema = EmptyObjSchema;
export type TournamentStartNextStagePayload = z.input<
  typeof TournamentStartNextStagePayloadSchema
>;

export const TournamentRestartPayloadSchema = EmptyObjSchema;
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
  turnTimerSec: TurnTimerBaseSchema.optional(),
  gameConfig: z.unknown().optional(),
});

export const TournamentSetRolePayloadSchema = z.object({
  targetPlayerId: z
    .string({ required_error: 'Не вказано учасника' })
    .trim()
    .min(1, 'Не вказано учасника'),
  role: RoleBaseSchema,
});
export type TournamentSetRolePayload = z.infer<typeof TournamentSetRolePayloadSchema>;

export const TournamentKickParticipantPayloadSchema = z.object({
  targetPlayerId: z
    .string({ required_error: 'Не вказано учасника для виключення' })
    .trim()
    .min(1, 'Не вказано учасника для виключення'),
});
export type TournamentKickParticipantPayload = z.infer<
  typeof TournamentKickParticipantPayloadSchema
>;

export const TournamentUpdateNicknamePayloadSchema = z.object({
  nickname: NicknameBaseSchema,
});
export type TournamentUpdateNicknamePayload = z.infer<
  typeof TournamentUpdateNicknamePayloadSchema
>;

export const TournamentWatchMatchPayloadSchema = z.object({
  matchId: z.string().trim().min(1).max(32).nullable(),
});
export type TournamentWatchMatchPayload = z.infer<typeof TournamentWatchMatchPayloadSchema>;

export interface TournamentMovePayload {
  move: unknown;
}

export const TournamentMovePayloadSchema: z.ZodType<
  TournamentMovePayload,
  z.ZodTypeDef,
  unknown
> = z
  .object(
    { move: z.unknown() },
    { invalid_type_error: 'Некоректний формат запиту ходу' },
  )
  .refine((val) => val.move !== undefined, {
    message: 'Не вказано дані ходу',
    path: ['move'],
  })
  .transform((val): TournamentMovePayload => ({ move: val.move }));

export const TournamentResignPayloadSchema = EmptyObjSchema;
export type TournamentResignPayload = z.input<typeof TournamentResignPayloadSchema>;

export const TournamentOfferDrawPayloadSchema = EmptyObjSchema;
export type TournamentOfferDrawPayload = z.input<typeof TournamentOfferDrawPayloadSchema>;

export const TournamentRespondDrawPayloadSchema = z.object({
  accept: z.boolean(),
});
export type TournamentRespondDrawPayload = z.infer<typeof TournamentRespondDrawPayloadSchema>;

export const TournamentHostForfeitMatchPayloadSchema = z.object({
  matchId: z.string().trim().min(1, 'Не вказано матч'),
  winnerId: z.string().trim().min(1, 'Не вказано переможця'),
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
