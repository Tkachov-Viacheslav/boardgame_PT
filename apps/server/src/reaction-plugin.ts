import { randomUUID } from 'node:crypto';
import type { ReactionEmoji, RoomReactionEvent } from '@boardgame/shared';
import {
  DEFAULT_REACTION_COOLDOWN_MS,
  errorResult,
  okResult,
  type ParticipantSocket,
  type RoomActionResult,
} from './room-types';

export type ReactionChannelEvent = 'room:reaction' | 'tournament:reaction';

export interface ReactionSender {
  readonly id: string;
  readonly nickname: string;
}

export interface ReactionPluginOptions {
  eventName: ReactionChannelEvent;
  cooldownMs?: number;
}

export class ReactionPlugin {
  private readonly eventName: ReactionChannelEvent;
  private readonly cooldownMs: number;
  private readonly lastSentAtByPlayerId = new Map<string, number>();

  public constructor(options: ReactionPluginOptions) {
    this.eventName = options.eventName;
    this.cooldownMs = options.cooldownMs ?? DEFAULT_REACTION_COOLDOWN_MS;
  }

  public send(
    sender: ReactionSender,
    emoji: ReactionEmoji,
    recipients: Iterable<ParticipantSocket>,
  ): RoomActionResult {
    const nowMs = Date.now();
    const lastSentAt = this.lastSentAtByPlayerId.get(sender.id);
    if (lastSentAt !== undefined && nowMs - lastSentAt < this.cooldownMs) {
      return errorResult('RATE_LIMITED', 'Зачекайте 2 секунди перед наступною реакцією');
    }

    this.lastSentAtByPlayerId.set(sender.id, nowMs);
    const event: RoomReactionEvent = {
      id: randomUUID(),
      playerId: sender.id,
      nickname: sender.nickname,
      emoji,
      timestampMs: nowMs,
    };
    for (const socket of recipients) {
      socket.emit(this.eventName, event);
    }
    return okResult();
  }

  public clearPlayer(playerId: string): void {
    this.lastSentAtByPlayerId.delete(playerId);
  }

  public clear(): void {
    this.lastSentAtByPlayerId.clear();
  }
}
