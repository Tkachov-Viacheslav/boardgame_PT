import { z } from 'zod';
import { BOT_DIFFICULTIES } from './bot-types';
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
} from './protocol-common';
import {
  GAME_IDS,
  REACTION_EMOJIS,
  type GameId,
  type ReactionEmoji,
  type RoomStateView,
  type TurnTimerOption,
} from './types';
import {
  TournamentCreatePayloadSchema,
  TournamentHostForfeitMatchPayloadSchema,
  TournamentJoinPayloadSchema,
  TournamentKickParticipantPayloadSchema,
  TournamentLeavePayloadSchema,
  TournamentMovePayloadSchema,
  TournamentOfferDrawPayloadSchema,
  TournamentResignPayloadSchema,
  TournamentRespondDrawPayloadSchema,
  TournamentRestartPayloadSchema,
  TournamentSetRolePayloadSchema,
  TournamentStartNextStagePayloadSchema,
  TournamentStartPayloadSchema,
  TournamentUpdateNicknamePayloadSchema,
  TournamentUpdateSettingsPayloadSchema,
  TournamentWatchMatchPayloadSchema,
  type TournamentCreatePayload,
  type TournamentHostForfeitMatchPayload,
  type TournamentJoinPayload,
  type TournamentKickParticipantPayload,
  type TournamentLeavePayload,
  type TournamentMovePayload,
  type TournamentOfferDrawPayload,
  type TournamentResignPayload,
  type TournamentRespondDrawPayload,
  type TournamentRestartPayload,
  type TournamentSessionAckData,
  type TournamentSetRolePayload,
  type TournamentStartNextStagePayload,
  type TournamentStartPayload,
  type TournamentUpdateNicknamePayload,
  type TournamentUpdateSettingsPayload,
  type TournamentWatchMatchPayload,
} from './tournament/protocol';
import type { TournamentStateView } from './tournament/types';

export {
  AuthTokenSchema,
  NicknameSchema,
  ParticipantRoleSchema,
  SessionTokenSchema,
  TurnTimerOptionSchema,
};

export const RoomCodeSchema = createSixCharCodeSchema('кімнати', 'Код кімнати');

export const GameIdSchema = z.enum(GAME_IDS, {
  error: 'Невідома гра',
});

export const BotDifficultySchema = z.enum(BOT_DIFFICULTIES, {
  error: 'Оберіть коректну складність бота',
});

export const ReactionEmojiSchema = z.enum(REACTION_EMOJIS, {
  error: 'Непідтримувана реакція',
});

export const RoomCreatePayloadSchema = z.object({
  nickname: NicknameSchema,
  gameId: GameIdSchema,
  turnTimerSec: TurnTimerOptionSchema,
  gameConfig: z.unknown().optional(),
  isPublic: z.boolean().optional(),
  sessionToken: SessionTokenSchema.optional(),
  authToken: AuthTokenSchema.optional(),
});
export const RoomCreateSchema = RoomCreatePayloadSchema;
export type RoomCreatePayload = z.infer<typeof RoomCreatePayloadSchema>;

export const RoomJoinPayloadSchema = z.object({
  code: RoomCodeSchema,
  nickname: NicknameSchema.optional(),
  sessionToken: SessionTokenSchema.optional(),
  authToken: AuthTokenSchema.optional(),
  preferredRole: ParticipantRoleSchema.optional(),
});
export const RoomJoinSchema = RoomJoinPayloadSchema;
export type RoomJoinPayload = z.infer<typeof RoomJoinPayloadSchema>;

export const RoomLeavePayloadSchema = EmptyEventObjectSchema;
export const RoomLeaveSchema = RoomLeavePayloadSchema;
export type RoomLeavePayload = z.input<typeof RoomLeavePayloadSchema>;

export const GameStartPayloadSchema = EmptyEventObjectSchema;
export const GameStartSchema = GameStartPayloadSchema;
export type GameStartPayload = z.input<typeof GameStartPayloadSchema>;

export const GameRestartPayloadSchema = EmptyEventObjectSchema;
export const GameRestartSchema = GameRestartPayloadSchema;
export type GameRestartPayload = z.input<typeof GameRestartPayloadSchema>;

export const GameRematchPayloadSchema = EmptyEventObjectSchema;
export const GameRematchSchema = GameRematchPayloadSchema;
export type GameRematchPayload = z.input<typeof GameRematchPayloadSchema>;

export const GameRespondRematchPayloadSchema = z.object({
  accept: z.boolean(),
});
export type GameRespondRematchPayload = z.infer<typeof GameRespondRematchPayloadSchema>;

export type GameMovePayload = MovePayload;

export const GameMovePayloadSchema = MovePayloadSchema;
export const GameMoveSchema = GameMovePayloadSchema;

export const HostTogglePausePayloadSchema = EmptyEventObjectSchema;
export const HostTogglePauseSchema = HostTogglePausePayloadSchema;
export type HostTogglePausePayload = z.input<typeof HostTogglePausePayloadSchema>;

export const HostForceSkipPayloadSchema = EmptyEventObjectSchema;
export const HostForceSkipSchema = HostForceSkipPayloadSchema;
export type HostForceSkipPayload = z.input<typeof HostForceSkipPayloadSchema>;

export const HostSetRolePayloadSchema = z.object({
  targetPlayerId: createRequiredIdSchema('Не вказано гравця'),
  role: ParticipantRoleSchema,
});
export const HostSetRoleSchema = HostSetRolePayloadSchema;
export type HostSetRolePayload = z.infer<typeof HostSetRolePayloadSchema>;

export const HostTransferHostPayloadSchema = z.object({
  targetPlayerId: createRequiredIdSchema('Не вказано нового хоста'),
});
export const HostTransferHostSchema = HostTransferHostPayloadSchema;
export type HostTransferHostPayload = z.infer<typeof HostTransferHostPayloadSchema>;

export const HostKickParticipantPayloadSchema = z.object({
  targetPlayerId: createRequiredIdSchema('Не вказано учасника для виключення'),
});
export const HostKickParticipantSchema = HostKickParticipantPayloadSchema;
export type HostKickParticipantPayload = z.infer<typeof HostKickParticipantPayloadSchema>;

export const RoomReactionPayloadSchema = z.object({
  emoji: ReactionEmojiSchema,
});
export const RoomReactionSchema = RoomReactionPayloadSchema;
export type RoomReactionPayload = z.infer<typeof RoomReactionPayloadSchema>;

export const RoomUpdateNicknamePayloadSchema = z.object({
  nickname: NicknameSchema,
});
export const RoomUpdateNicknameSchema = RoomUpdateNicknamePayloadSchema;
export type RoomUpdateNicknamePayload = z.infer<typeof RoomUpdateNicknamePayloadSchema>;

export interface HostUpdateSettingsPayload {
  gameId?: GameId;
  turnTimerSec?: TurnTimerOption;
  gameConfig?: unknown;
  isPublic?: boolean;
}

export const HostUpdateSettingsPayloadSchema: z.ZodType<HostUpdateSettingsPayload> = z.object({
  gameId: GameIdSchema.optional(),
  turnTimerSec: TurnTimerOptionSchema.optional(),
  gameConfig: z.unknown().optional(),
  isPublic: z.boolean().optional(),
});

export const GameResignPayloadSchema = EmptyEventObjectSchema;
export type GameResignPayload = z.input<typeof GameResignPayloadSchema>;

export const GameOfferDrawPayloadSchema = EmptyEventObjectSchema;
export type GameOfferDrawPayload = z.input<typeof GameOfferDrawPayloadSchema>;

export const GameRespondDrawPayloadSchema = RespondDrawPayloadSchema;
export type GameRespondDrawPayload = z.infer<typeof GameRespondDrawPayloadSchema>;

export const RoomSelectTeamPayloadSchema = z.object({
  teamIndex: z.union([z.literal(0), z.literal(1)], {
    error: 'Оберіть Команду 1 або Команду 2',
  }),
});
export type RoomSelectTeamPayload = z.infer<typeof RoomSelectTeamPayloadSchema>;

export const RoomToggleNextGameQueuePayloadSchema = EmptyEventObjectSchema;
export type RoomToggleNextGameQueuePayload = z.input<
  typeof RoomToggleNextGameQueuePayloadSchema
>;

export const RoomJoinGamePayloadSchema = EmptyEventObjectSchema;
export type RoomJoinGamePayload = z.input<typeof RoomJoinGamePayloadSchema>;

export const HostDraftNextPlayersPayloadSchema = EmptyEventObjectSchema;
export type HostDraftNextPlayersPayload = z.input<
  typeof HostDraftNextPlayersPayloadSchema
>;

export const HostAddBotPayloadSchema = z.object({
  difficulty: BotDifficultySchema.default('medium'),
  teamIndex: z
    .union([z.literal(0), z.literal(1)], {
      error: 'Оберіть Команду 1 або Команду 2',
    })
    .optional(),
});
export type HostAddBotPayload = z.infer<typeof HostAddBotPayloadSchema>;

export const HostUpdateBotPayloadSchema = z.object({
  targetPlayerId: createRequiredIdSchema('Не вказано бота'),
  difficulty: BotDifficultySchema.optional(),
  teamIndex: z
    .union([z.literal(0), z.literal(1)], {
      error: 'Оберіть Команду 1 або Команду 2',
    })
    .optional(),
});
export type HostUpdateBotPayload = z.infer<typeof HostUpdateBotPayloadSchema>;

export type AckError = {
  ok: false;
  code?: string;
  errorUk: string;
};

export type AckResponse<T = Record<string, never>> =
  | ([T] extends [Record<string, never> | void | undefined]
      ? { ok: true }
      : { ok: true } & T)
  | AckError;

export type AckCallback<T = Record<string, never>> = (response: AckResponse<T>) => void;

export interface RoomSessionAckData {
  code: string;
  playerId: string;
  sessionToken: string;
  state?: RoomStateView;
}

export interface RoomReactionEvent {
  id: string;
  playerId: string;
  nickname: string;
  emoji: ReactionEmoji;
  timestampMs: number;
}

export type NoticeSeverity = 'info' | 'warning';

export interface RoomNoticeEvent {
  messageUk: string;
  type?: NoticeSeverity;
  timestampMs?: number;
  fromAdmin?: boolean;
}

export interface RoomErrorEvent {
  code?: string;
  errorUk: string;
}

export interface RoomKickedEvent {
  code: string;
  reasonUk: string;
}

export interface UserPresenceView {
  online: boolean;
  roomCode?: string | null;
  gameId?: GameId | null;
  roomStatus?: 'lobby' | 'playing' | 'finished' | null;
}

export interface PresenceUpdateEvent {
  userId: string;
  presence: UserPresenceView;
}

export interface RoomInviteEvent {
  inviteId: string;
  fromUserId: string;
  fromNickname: string;
  fromAvatarUrl: string | null;
  roomCode: string;
  gameId: GameId;
  createdAtMs: number;
}

export const PresenceAuthPayloadSchema = z.object({
  authToken: z.string().trim().min(1, 'Не передано токен авторизації').max(4096),
  nickname: z.string().trim().max(24).optional(),
});
export type PresenceAuthPayload = z.infer<typeof PresenceAuthPayloadSchema>;

export const PresenceSubscribePayloadSchema = z.object({
  userIds: z.array(z.string().trim().min(1).max(64)).max(100),
});
export type PresenceSubscribePayload = z.infer<typeof PresenceSubscribePayloadSchema>;

export const InviteSendPayloadSchema = z.object({
  toUserId: createRequiredIdSchema('Не вказано отримувача запрошення'),
  roomCode: RoomCodeSchema,
  nickname: z.string().trim().max(24).optional(),
});
export type InviteSendPayload = z.infer<typeof InviteSendPayloadSchema>;

export interface PetVisitEvent {
  visitId: string;
  fromUserId: string;
  fromNickname: string;
  fromAvatarUrl: string | null;
  petId: string;
  petName: string;
  createdAtMs: number;
}

export const PetVisitPayloadSchema = z.object({
  toUserId: createRequiredIdSchema('Не вказано отримувача'),
  petId: z.string().trim().min(1).max(32),
  petName: z.string().trim().max(32).optional(),
  nickname: z.string().trim().max(24).optional(),
});
export type PetVisitPayload = z.infer<typeof PetVisitPayloadSchema>;

export interface PresenceSubscribeAckData {
  statuses: Record<string, UserPresenceView>;
}

export interface ClientToServerEvents {
  'room:create': (
    payload: RoomCreatePayload,
    ack: AckCallback<RoomSessionAckData>,
  ) => void;
  'room:join': (
    payload: RoomJoinPayload,
    ack: AckCallback<RoomSessionAckData>,
  ) => void;
  'room:leave': (payload: RoomLeavePayload, ack: AckCallback) => void;
  'game:start': (payload: GameStartPayload, ack: AckCallback) => void;
  'game:restart': (payload: GameRestartPayload, ack: AckCallback) => void;
  'game:rematch': (payload: GameRematchPayload, ack: AckCallback) => void;
  'game:respondRematch': (payload: GameRespondRematchPayload, ack: AckCallback) => void;
  'game:move': (payload: GameMovePayload, ack: AckCallback) => void;
  'host:togglePause': (payload: HostTogglePausePayload, ack: AckCallback) => void;
  'host:forceSkip': (payload: HostForceSkipPayload, ack: AckCallback) => void;
  'host:setRole': (payload: HostSetRolePayload, ack: AckCallback) => void;
  'host:transferHost': (payload: HostTransferHostPayload, ack: AckCallback) => void;
  'host:kickParticipant': (payload: HostKickParticipantPayload, ack: AckCallback) => void;
  'host:updateSettings': (payload: HostUpdateSettingsPayload, ack: AckCallback) => void;
  'game:resign': (payload: GameResignPayload, ack: AckCallback) => void;
  'game:offerDraw': (payload: GameOfferDrawPayload, ack: AckCallback) => void;
  'game:respondDraw': (payload: GameRespondDrawPayload, ack: AckCallback) => void;
  'room:reaction': (payload: RoomReactionPayload, ack: AckCallback) => void;
  'room:updateNickname': (payload: RoomUpdateNicknamePayload, ack: AckCallback) => void;
  'room:selectTeam': (payload: RoomSelectTeamPayload, ack: AckCallback) => void;
  'room:toggleNextGameQueue': (
    payload: RoomToggleNextGameQueuePayload,
    ack: AckCallback,
  ) => void;
  'room:joinGame': (payload: RoomJoinGamePayload, ack: AckCallback) => void;
  'host:draftNextPlayers': (
    payload: HostDraftNextPlayersPayload,
    ack: AckCallback,
  ) => void;
  'host:addBot': (payload: HostAddBotPayload, ack: AckCallback) => void;
  'host:updateBot': (payload: HostUpdateBotPayload, ack: AckCallback) => void;
  'tournament:create': (
    payload: TournamentCreatePayload,
    ack: AckCallback<TournamentSessionAckData>,
  ) => void;
  'tournament:join': (
    payload: TournamentJoinPayload,
    ack: AckCallback<TournamentSessionAckData>,
  ) => void;
  'tournament:leave': (payload: TournamentLeavePayload, ack: AckCallback) => void;
  'tournament:start': (payload: TournamentStartPayload, ack: AckCallback) => void;
  'tournament:startNextStage': (
    payload: TournamentStartNextStagePayload,
    ack: AckCallback,
  ) => void;
  'tournament:restart': (payload: TournamentRestartPayload, ack: AckCallback) => void;
  'tournament:updateSettings': (
    payload: TournamentUpdateSettingsPayload,
    ack: AckCallback,
  ) => void;
  'tournament:setRole': (payload: TournamentSetRolePayload, ack: AckCallback) => void;
  'tournament:kickParticipant': (
    payload: TournamentKickParticipantPayload,
    ack: AckCallback,
  ) => void;
  'tournament:updateNickname': (
    payload: TournamentUpdateNicknamePayload,
    ack: AckCallback,
  ) => void;
  'tournament:watchMatch': (payload: TournamentWatchMatchPayload, ack: AckCallback) => void;
  'tournament:move': (payload: TournamentMovePayload, ack: AckCallback) => void;
  'tournament:resign': (payload: TournamentResignPayload, ack: AckCallback) => void;
  'tournament:offerDraw': (payload: TournamentOfferDrawPayload, ack: AckCallback) => void;
  'tournament:respondDraw': (
    payload: TournamentRespondDrawPayload,
    ack: AckCallback,
  ) => void;
  'tournament:hostForfeitMatch': (
    payload: TournamentHostForfeitMatchPayload,
    ack: AckCallback,
  ) => void;
  'tournament:reaction': (payload: RoomReactionPayload, ack: AckCallback) => void;
  'presence:auth': (payload: PresenceAuthPayload, ack: AckCallback) => void;
  'presence:subscribe': (
    payload: PresenceSubscribePayload,
    ack: AckCallback<PresenceSubscribeAckData>,
  ) => void;
  'invite:send': (payload: InviteSendPayload, ack: AckCallback) => void;
  'pet:visit': (payload: PetVisitPayload, ack: AckCallback) => void;
}

export interface ServerToClientEvents {
  'room:state': (state: RoomStateView) => void;
  'room:reaction': (event: RoomReactionEvent) => void;
  'room:notice': (event: RoomNoticeEvent) => void;
  'room:error': (event: RoomErrorEvent) => void;
  'room:kicked': (event: RoomKickedEvent) => void;
  'tournament:state': (state: TournamentStateView) => void;
  'tournament:reaction': (event: RoomReactionEvent) => void;
  'tournament:notice': (event: RoomNoticeEvent) => void;
  'tournament:error': (event: RoomErrorEvent) => void;
  'tournament:kicked': (event: RoomKickedEvent) => void;
  'presence:update': (event: PresenceUpdateEvent) => void;
  'invite:received': (event: RoomInviteEvent) => void;
  'pet:visited': (event: PetVisitEvent) => void;
}

export const CLIENT_EVENT_SCHEMAS = {
  'room:create': RoomCreatePayloadSchema,
  'room:join': RoomJoinPayloadSchema,
  'room:leave': RoomLeavePayloadSchema,
  'game:start': GameStartPayloadSchema,
  'game:restart': GameRestartPayloadSchema,
  'game:rematch': GameRematchPayloadSchema,
  'game:respondRematch': GameRespondRematchPayloadSchema,
  'game:move': GameMovePayloadSchema,
  'host:togglePause': HostTogglePausePayloadSchema,
  'host:forceSkip': HostForceSkipPayloadSchema,
  'host:setRole': HostSetRolePayloadSchema,
  'host:transferHost': HostTransferHostPayloadSchema,
  'host:kickParticipant': HostKickParticipantPayloadSchema,
  'host:updateSettings': HostUpdateSettingsPayloadSchema,
  'game:resign': GameResignPayloadSchema,
  'game:offerDraw': GameOfferDrawPayloadSchema,
  'game:respondDraw': GameRespondDrawPayloadSchema,
  'room:reaction': RoomReactionPayloadSchema,
  'room:updateNickname': RoomUpdateNicknamePayloadSchema,
  'room:selectTeam': RoomSelectTeamPayloadSchema,
  'room:toggleNextGameQueue': RoomToggleNextGameQueuePayloadSchema,
  'room:joinGame': RoomJoinGamePayloadSchema,
  'host:draftNextPlayers': HostDraftNextPlayersPayloadSchema,
  'host:addBot': HostAddBotPayloadSchema,
  'host:updateBot': HostUpdateBotPayloadSchema,
  'tournament:create': TournamentCreatePayloadSchema,
  'tournament:join': TournamentJoinPayloadSchema,
  'tournament:leave': TournamentLeavePayloadSchema,
  'tournament:start': TournamentStartPayloadSchema,
  'tournament:startNextStage': TournamentStartNextStagePayloadSchema,
  'tournament:restart': TournamentRestartPayloadSchema,
  'tournament:updateSettings': TournamentUpdateSettingsPayloadSchema,
  'tournament:setRole': TournamentSetRolePayloadSchema,
  'tournament:kickParticipant': TournamentKickParticipantPayloadSchema,
  'tournament:updateNickname': TournamentUpdateNicknamePayloadSchema,
  'tournament:watchMatch': TournamentWatchMatchPayloadSchema,
  'tournament:move': TournamentMovePayloadSchema,
  'tournament:resign': TournamentResignPayloadSchema,
  'tournament:offerDraw': TournamentOfferDrawPayloadSchema,
  'tournament:respondDraw': TournamentRespondDrawPayloadSchema,
  'tournament:hostForfeitMatch': TournamentHostForfeitMatchPayloadSchema,
  'tournament:reaction': RoomReactionPayloadSchema,
  'presence:auth': PresenceAuthPayloadSchema,
  'presence:subscribe': PresenceSubscribePayloadSchema,
  'invite:send': InviteSendPayloadSchema,
  'pet:visit': PetVisitPayloadSchema,
} as const;
