import type { AdminHourlyStatPoint } from './admin-types';
import type { SupabaseBackendService } from './supabase-service';

const SAMPLE_INTERVAL_MS = 60_000;
const FLUSH_INTERVAL_MS = 30 * 60_000;

function getUtcHourBucketIso(date = new Date()): string {
  const truncated = new Date(date.getTime());
  truncated.setUTCMinutes(0, 0, 0);
  return truncated.toISOString();
}

export interface AdminStatsCollectorOptions {
  getConnectedSockets: () => number;
  getActiveRooms: () => number;
  supabaseService?: SupabaseBackendService;
}

export class AdminStatsCollector {
  private readonly getConnectedSockets: () => number;
  private readonly getActiveRooms: () => number;
  private readonly supabaseService?: SupabaseBackendService;

  private currentBucket: string = getUtcHourBucketIso();
  private peakSockets = 0;
  private peakRooms = 0;
  private pendingRoomsCreated = 0;
  private pendingTournamentsCreated = 0;
  private sampleTimer: ReturnType<typeof setInterval> | null = null;
  private flushTimer: ReturnType<typeof setInterval> | null = null;

  public constructor(options: AdminStatsCollectorOptions) {
    this.getConnectedSockets = options.getConnectedSockets;
    this.getActiveRooms = options.getActiveRooms;
    this.supabaseService = options.supabaseService;

    this.sampleTimer = setInterval(() => this.sample(), SAMPLE_INTERVAL_MS);
    this.sampleTimer.unref?.();

    this.flushTimer = setInterval(() => {
      void this.flush();
    }, FLUSH_INTERVAL_MS);
    this.flushTimer.unref?.();
  }

  public sample(): void {
    const bucket = getUtcHourBucketIso();
    if (bucket !== this.currentBucket) {
      void this.flush();
      this.currentBucket = bucket;
      this.peakSockets = 0;
      this.peakRooms = 0;
    }
    const sockets = this.getConnectedSockets();
    const rooms = this.getActiveRooms();
    if (sockets > this.peakSockets) this.peakSockets = sockets;
    if (rooms > this.peakRooms) this.peakRooms = rooms;
  }

  public recordRoomCreated(): void {
    this.sample();
    this.pendingRoomsCreated += 1;
  }

  public recordTournamentCreated(): void {
    this.sample();
    this.pendingTournamentsCreated += 1;
  }

  public getCurrentSnapshot(): AdminHourlyStatPoint {
    this.sample();
    return {
      hourBucket: this.currentBucket,
      peakSockets: this.peakSockets,
      peakRooms: this.peakRooms,
      roomsCreated: this.pendingRoomsCreated,
      tournamentsCreated: this.pendingTournamentsCreated,
    };
  }

  public async flush(): Promise<void> {
    if (!this.supabaseService?.recordHourlyServerStat) {
      return;
    }
    if (
      this.peakSockets === 0 &&
      this.peakRooms === 0 &&
      this.pendingRoomsCreated === 0 &&
      this.pendingTournamentsCreated === 0
    ) {
      return;
    }
    const roomsDelta = this.pendingRoomsCreated;
    const tournamentsDelta = this.pendingTournamentsCreated;
    const payload = {
      hourBucket: this.currentBucket,
      peakSockets: this.peakSockets,
      peakRooms: this.peakRooms,
      roomsCreated: roomsDelta,
      tournamentsCreated: tournamentsDelta,
    };
    this.pendingRoomsCreated = 0;
    this.pendingTournamentsCreated = 0;
    try {
      await this.supabaseService.recordHourlyServerStat(payload);
    } catch (err) {
      this.pendingRoomsCreated += roomsDelta;
      this.pendingTournamentsCreated += tournamentsDelta;
      console.warn(
        JSON.stringify({
          severity: 'WARNING',
          message: 'Failed to flush hourly server stats',
          errorMessage: err instanceof Error ? err.message.slice(0, 200) : 'Unknown error',
        }),
      );
    }
  }

  public dispose(): void {
    if (this.sampleTimer !== null) {
      clearInterval(this.sampleTimer);
      this.sampleTimer = null;
    }
    if (this.flushTimer !== null) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    void this.flush();
  }
}
