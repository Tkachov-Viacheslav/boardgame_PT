import {
  createBotMatchMemory,
  type BotDifficulty,
  type BotMatchMemory,
  type GamePlugin,
} from '@boardgame/shared';
import type { ParticipantRecord, RoomActionResult } from './room-types';

interface ScheduledBotAction {
  readonly actionKey: string;
  readonly timer: ReturnType<typeof setTimeout>;
}

export interface BotOrchestratorHooks {
  getPlugin: () => GamePlugin;
  isPlaying: () => boolean;
  isPaused: () => boolean;
  isTransitionActive: () => boolean;
  getConnectedHumanCount: () => number;
  getGameState: () => unknown;
  getSeatedBots: () => ParticipantRecord[];
  executeBotMove: (botId: string, move: unknown) => RoomActionResult;
  onBotErrorFallback: (botId: string) => void;
}

const DEFAULT_THINK_DELAY_MS = 650;
const MIN_DELAY_MS = 250;

export class BotOrchestrator {
  private readonly hooks: BotOrchestratorHooks;
  private readonly fixedDelayMs?: number;
  private readonly scheduled = new Map<string, ScheduledBotAction>();
  private memory: BotMatchMemory = createBotMatchMemory();
  private stateVersion = 0;
  private consecutiveFailures = 0;

  public constructor(hooks: BotOrchestratorHooks, fixedDelayMs?: number) {
    this.hooks = hooks;
    this.fixedDelayMs = fixedDelayMs;
  }

  public resetMatchMemory(): void {
    this.clearAll();
    this.memory = createBotMatchMemory();
    this.stateVersion += 1;
    this.consecutiveFailures = 0;
  }

  public onStateChanged(previousState: unknown, nextState: unknown): void {
    this.stateVersion += 1;
    if (previousState === null) {
      this.memory = createBotMatchMemory();
      this.consecutiveFailures = 0;
    }

    const plugin = this.hooks.getPlugin();
    if (nextState !== null && plugin.observeStateForBot) {
      try {
        plugin.observeStateForBot(previousState, nextState, this.memory);
      } catch {
        // Не дозволяємо помилці спостерігача зірвати партію
      }
    }

    this.sync();
  }

  public sync(): void {
    if (
      !this.hooks.isPlaying() ||
      this.hooks.isPaused() ||
      this.hooks.isTransitionActive() ||
      this.hooks.getConnectedHumanCount() === 0
    ) {
      this.clearAll();
      return;
    }

    const plugin = this.hooks.getPlugin();
    const state = this.hooks.getGameState();
    if (state === null || !plugin.chooseBotMove) {
      this.clearAll();
      return;
    }

    const actionableIds = this.resolveActionableIds(plugin, state);
    const actionableSet = new Set(actionableIds);
    const bots = this.hooks.getSeatedBots().filter((bot) => actionableSet.has(bot.id));
    const activeBotIds = new Set(bots.map((bot) => bot.id));

    // Скасовуємо таймери для ботів, яким вже не треба ходити
    for (const [botId, entry] of this.scheduled.entries()) {
      if (!activeBotIds.has(botId)) {
        clearTimeout(entry.timer);
        this.scheduled.delete(botId);
      }
    }

    for (const bot of bots) {
      const actionKey = plugin.getBotActionKey
        ? plugin.getBotActionKey(state, bot.id)
        : String(this.stateVersion);
      const existing = this.scheduled.get(bot.id);
      if (existing && existing.actionKey === actionKey) {
        continue;
      }
      if (existing) {
        clearTimeout(existing.timer);
        this.scheduled.delete(bot.id);
      }
      this.scheduleBotTurn(bot, actionKey, plugin, state);
    }
  }

  public clearAll(): void {
    for (const entry of this.scheduled.values()) {
      clearTimeout(entry.timer);
    }
    this.scheduled.clear();
  }

  public dispose(): void {
    this.clearAll();
  }

  private resolveActionableIds(plugin: GamePlugin, state: unknown): string[] {
    if (plugin.getBotActionablePlayerIds) {
      return plugin.getBotActionablePlayerIds(state);
    }
    const target = plugin.getTimerTargetPlayerId(state);
    return target ? [target] : [];
  }

  private scheduleBotTurn(
    bot: ParticipantRecord,
    actionKey: string,
    plugin: GamePlugin,
    state: unknown,
  ): void {
    const difficulty: BotDifficulty = bot.botDifficulty ?? 'medium';
    const isParallelGame = Boolean(plugin.getBotActionKey);
    let precomputedMove: unknown | undefined;
    let delayMs = this.fixedDelayMs ?? DEFAULT_THINK_DELAY_MS;

    if (isParallelGame && plugin.chooseBotMove) {
      try {
        const decision = plugin.chooseBotMove({
          state,
          botId: bot.id,
          difficulty,
          rng: Math.random,
          memory: this.memory,
        });
        if (!decision) {
          return;
        }
        precomputedMove = decision.move;
        delayMs =
          this.fixedDelayMs !== undefined
            ? this.fixedDelayMs
            : Math.max(MIN_DELAY_MS, decision.delayMs ?? DEFAULT_THINK_DELAY_MS);
      } catch {
        return;
      }
    } else if (this.fixedDelayMs === undefined) {
      // Легка випадкова варіація для живої поведінки бота
      const base = difficulty === 'easy' ? 580 : difficulty === 'medium' ? 680 : 760;
      delayMs = base + Math.floor(Math.random() * 180);
    }

    const timer = setTimeout(() => {
      this.scheduled.delete(bot.id);
      this.runScheduledTurn(bot.id, difficulty, precomputedMove);
    }, delayMs);

    this.scheduled.set(bot.id, { actionKey, timer });
  }

  private runScheduledTurn(
    botId: string,
    difficulty: BotDifficulty,
    precomputedMove?: unknown,
  ): void {
    if (
      !this.hooks.isPlaying() ||
      this.hooks.isPaused() ||
      this.hooks.isTransitionActive() ||
      this.hooks.getConnectedHumanCount() === 0
    ) {
      return;
    }

    const plugin = this.hooks.getPlugin();
    const state = this.hooks.getGameState();
    if (state === null || !plugin.chooseBotMove) {
      return;
    }

    try {
      const move =
        precomputedMove !== undefined
          ? precomputedMove
          : plugin.chooseBotMove({
              state,
              botId,
              difficulty,
              rng: Math.random,
              memory: this.memory,
            })?.move;

      if (move === undefined) {
        return;
      }

      const res = this.hooks.executeBotMove(botId, move);
      if (res.ok) {
        this.consecutiveFailures = 0;
      } else {
        this.handleBotFailure(botId);
      }
    } catch {
      this.handleBotFailure(botId);
    }
  }

  private handleBotFailure(botId: string): void {
    this.consecutiveFailures += 1;
    if (this.consecutiveFailures <= 2) {
      this.hooks.onBotErrorFallback(botId);
    }
  }
}
