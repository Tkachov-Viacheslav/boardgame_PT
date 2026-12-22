import type { AdminServerErrorEntry, AdminServerErrorSource } from './admin-types';

const DEFAULT_MAX_ERRORS = 60;
const MAX_STACK_LENGTH = 1600;
const DEDUP_WINDOW_MS = 10 * 60 * 1000;

function extractErrorDetails(err: unknown): { message: string; stack: string | null } {
  if (err instanceof Error) {
    const rawStack = typeof err.stack === 'string' ? err.stack.trim() : null;
    return {
      message: err.message.trim() || err.name || 'Server error',
      stack: rawStack ? rawStack.slice(0, MAX_STACK_LENGTH) : null,
    };
  }
  if (typeof err === 'string' && err.trim().length > 0) {
    return { message: err.trim(), stack: null };
  }
  return { message: 'Невідома серверна помилка', stack: null };
}

export class AdminErrorLog {
  private readonly entries: AdminServerErrorEntry[] = [];
  private readonly maxErrors: number;
  private nextId = 1;

  public constructor(maxErrors = DEFAULT_MAX_ERRORS) {
    this.maxErrors = maxErrors;
  }

  public record(
    source: AdminServerErrorSource,
    err: unknown,
    context?: string,
  ): void {
    const { message, stack } = extractErrorDetails(err);
    const normalizedContext = context?.trim() ? context.trim() : null;
    const now = Date.now();

    const existingIdx = this.entries.findIndex(
      (item) =>
        item.source === source &&
        item.message === message &&
        item.context === normalizedContext &&
        now - item.timestampMs <= DEDUP_WINDOW_MS,
    );

    if (existingIdx >= 0) {
      const existing = this.entries[existingIdx]!;
      existing.count += 1;
      existing.timestampMs = now;
      if (stack && !existing.stack) {
        existing.stack = stack;
      }
      if (existingIdx > 0) {
        this.entries.splice(existingIdx, 1);
        this.entries.unshift(existing);
      }
      return;
    }

    this.entries.unshift({
      id: this.nextId,
      timestampMs: now,
      source,
      message,
      stack,
      context: normalizedContext,
      count: 1,
    });
    this.nextId += 1;

    if (this.entries.length > this.maxErrors) {
      this.entries.length = this.maxErrors;
    }
  }

  public list(): AdminServerErrorEntry[] {
    return this.entries.map((entry) => ({ ...entry }));
  }

  public clear(): void {
    this.entries.length = 0;
  }
}
