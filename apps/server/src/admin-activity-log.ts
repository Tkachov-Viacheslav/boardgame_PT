import type { AdminActivityCategory, AdminActivityEvent } from './admin-types';

const DEFAULT_MAX_EVENTS = 50;

export class AdminActivityLog {
  private readonly events: AdminActivityEvent[] = [];
  private readonly maxEvents: number;
  private nextId = 1;

  public constructor(maxEvents = DEFAULT_MAX_EVENTS) {
    this.maxEvents = maxEvents;
  }

  public record(category: AdminActivityCategory, messageUk: string): void {
    this.events.unshift({
      id: this.nextId,
      timestampMs: Date.now(),
      category,
      messageUk,
    });
    this.nextId += 1;
    if (this.events.length > this.maxEvents) {
      this.events.length = this.maxEvents;
    }
  }

  public list(): AdminActivityEvent[] {
    return [...this.events];
  }
}
