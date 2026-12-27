import { z } from 'zod';
import { PARTICIPANT_ROLES } from './types';

export const NicknameSchema = z
  .string({ required_error: 'Введіть нікнейм', invalid_type_error: 'Нікнейм має бути рядком' })
  .trim()
  .min(1, 'Введіть нікнейм')
  .max(24, 'Нікнейм може містити щонайбільше 24 символи');

export function createSixCharCodeSchema(genitiveLabel: string, nominativeLabel: string) {
  return z
    .string({
      required_error: `Введіть код ${genitiveLabel}`,
      invalid_type_error: `${nominativeLabel} має бути рядком`,
    })
    .trim()
    .transform((val) => val.toUpperCase())
    .pipe(
      z
        .string()
        .length(6, `${nominativeLabel} має містити рівно 6 символів`)
        .regex(/^[A-Z0-9]{6}$/, `${nominativeLabel} може містити лише латинські літери та цифри`),
    );
}

export const TurnTimerOptionSchema = z.union(
  [z.literal(0), z.literal(30), z.literal(60), z.literal(90)],
  { errorMap: () => ({ message: 'Оберіть коректний таймер ходу (0, 30, 60 або 90 с)' }) },
);

export const ParticipantRoleSchema = z.enum(PARTICIPANT_ROLES, {
  errorMap: () => ({ message: 'Некоректна роль учасника' }),
});

export const SessionTokenSchema = z
  .string({ invalid_type_error: 'Токен сесії має бути рядком' })
  .trim()
  .min(1, 'Токен сесії не може бути порожнім')
  .max(128, 'Токен сесії занадто довгий');

export const AuthTokenSchema = z
  .string({ invalid_type_error: 'Токен авторизації має бути рядком' })
  .trim()
  .min(1, 'Токен авторизації не може бути порожнім')
  .max(4096, 'Токен авторизації занадто довгий');

export const EmptyEventObjectSchema = z
  .object({}, { invalid_type_error: 'Очікувався обʼєкт параметрів' })
  .optional()
  .transform(() => ({}));

export function createRequiredIdSchema(missingMessage: string, maxLength = 128) {
  return z
    .string({ required_error: missingMessage })
    .trim()
    .min(1, missingMessage)
    .max(maxLength, 'Ідентифікатор занадто довгий');
}

export interface MovePayload {
  move: unknown;
}

export const MovePayloadSchema: z.ZodType<MovePayload, z.ZodTypeDef, unknown> = z
  .object(
    { move: z.unknown() },
    { invalid_type_error: 'Некоректний формат запиту ходу' },
  )
  .refine((val) => val.move !== undefined, {
    message: 'Не вказано дані ходу',
    path: ['move'],
  })
  .transform((val): MovePayload => ({ move: val.move }));

export const RespondDrawPayloadSchema = z.object({
  accept: z.boolean(),
});
