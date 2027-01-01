'use client';

import { useCallback, useState } from 'react';
import type { GameId } from '@boardgame/shared';
import { loadSupabaseBrowserClient } from '@/lib/supabaseLazy';

export interface PlayerGameStat {
  gameId: GameId;
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  currentStreak: number;
  bestStreak: number;
}

export interface MatchHistoryItem {
  id: number;
  gameId: GameId;
  outcome: 'win' | 'loss' | 'draw';
  source: 'room' | 'tournament';
  roomCode: string | null;
  opponents: string[];
  reasonUk: string | null;
  gameConfig: Record<string, unknown> | null;
  playedAt: string;
}

export interface TournamentTrophy {
  id: number;
  gameId: GameId;
  tournamentCode: string;
  playersCount: number;
  bestOf: 1 | 3 | 5;
  gameConfig: Record<string, unknown> | null;
  wonAt: string;
}

function normalizeGameConfig(value: unknown): Record<string, unknown> | null {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function mapHistoryRow(row: Record<string, unknown>): MatchHistoryItem {
  return {
    id: Number(row.id),
    gameId: row.game_id as GameId,
    outcome:
      row.outcome === 'win' || row.outcome === 'loss' || row.outcome === 'draw'
        ? row.outcome
        : 'loss',
    source: row.source === 'tournament' ? 'tournament' : 'room',
    roomCode: typeof row.room_code === 'string' ? row.room_code : null,
    opponents: Array.isArray(row.opponents)
      ? row.opponents.filter((v): v is string => typeof v === 'string')
      : [],
    reasonUk: typeof row.reason_uk === 'string' ? row.reason_uk : null,
    gameConfig: normalizeGameConfig(row.game_config),
    playedAt: String(row.played_at ?? ''),
  };
}

function mapTrophyRow(row: Record<string, unknown>): TournamentTrophy {
  return {
    id: Number(row.id),
    gameId: row.game_id as GameId,
    tournamentCode: String(row.tournament_code ?? ''),
    playersCount: Number(row.players_count ?? 2),
    bestOf: row.best_of === 3 || row.best_of === 5 ? row.best_of : 1,
    gameConfig: normalizeGameConfig(row.game_config),
    wonAt: String(row.won_at ?? ''),
  };
}

export function useProfileStats() {
  const [stats, setStats] = useState<PlayerGameStat[]>([]);
  const [matchHistory, setMatchHistory] = useState<MatchHistoryItem[]>([]);
  const [trophies, setTrophies] = useState<TournamentTrophy[]>([]);
  const [statsLoading, setStatsLoading] = useState<boolean>(false);

  const resetStats = useCallback((): void => {
    setStats([]);
    setMatchHistory([]);
    setTrophies([]);
  }, []);

  const loadStatsForUser = useCallback(async (userId: string): Promise<void> => {
    const client = await loadSupabaseBrowserClient();
    if (!client) return;
    setStatsLoading(true);
    try {
      const [statsRes, historyRes, trophiesRes] = await Promise.all([
        client
          .from('player_game_stats')
          .select('game_id, games_played, wins, losses, draws, current_streak, best_streak')
          .eq('user_id', userId)
          .order('games_played', { ascending: false }),
        client
          .from('player_match_history')
          .select('id, game_id, outcome, source, room_code, opponents, reason_uk, game_config, played_at')
          .eq('user_id', userId)
          .order('played_at', { ascending: false })
          .limit(25),
        client
          .from('player_tournament_trophies')
          .select('id, game_id, tournament_code, players_count, best_of, game_config, won_at')
          .eq('user_id', userId)
          .order('won_at', { ascending: false })
          .limit(50),
      ]);

      if (!statsRes.error && Array.isArray(statsRes.data)) {
        setStats(
          statsRes.data.map((row) => ({
            gameId: row.game_id as GameId,
            gamesPlayed: Number(row.games_played ?? 0),
            wins: Number(row.wins ?? 0),
            losses: Number(row.losses ?? 0),
            draws: Number(row.draws ?? 0),
            currentStreak: Number(row.current_streak ?? 0),
            bestStreak: Number(row.best_streak ?? 0),
          })),
        );
      } else if (statsRes.error) {
        const legacy = await client
          .from('player_game_stats')
          .select('game_id, games_played, wins, losses, draws')
          .eq('user_id', userId)
          .order('games_played', { ascending: false });
        if (!legacy.error && Array.isArray(legacy.data)) {
          setStats(
            legacy.data.map((row) => ({
              gameId: row.game_id as GameId,
              gamesPlayed: Number(row.games_played ?? 0),
              wins: Number(row.wins ?? 0),
              losses: Number(row.losses ?? 0),
              draws: Number(row.draws ?? 0),
              currentStreak: 0,
              bestStreak: 0,
            })),
          );
        }
      }

      if (!historyRes.error && Array.isArray(historyRes.data)) {
        setMatchHistory(
          historyRes.data.map((row) => mapHistoryRow(row as Record<string, unknown>)),
        );
      } else if (historyRes.error) {
        const legacy = await client
          .from('player_match_history')
          .select('id, game_id, outcome, source, room_code, opponents, reason_uk, played_at')
          .eq('user_id', userId)
          .order('played_at', { ascending: false })
          .limit(25);
        if (!legacy.error && Array.isArray(legacy.data)) {
          setMatchHistory(
            legacy.data.map((row) => mapHistoryRow(row as Record<string, unknown>)),
          );
        }
      }

      if (!trophiesRes.error && Array.isArray(trophiesRes.data)) {
        setTrophies(
          trophiesRes.data.map((row) => mapTrophyRow(row as Record<string, unknown>)),
        );
      } else if (trophiesRes.error) {
        const legacy = await client
          .from('player_tournament_trophies')
          .select('id, game_id, tournament_code, players_count, best_of, won_at')
          .eq('user_id', userId)
          .order('won_at', { ascending: false })
          .limit(50);
        if (!legacy.error && Array.isArray(legacy.data)) {
          setTrophies(
            legacy.data.map((row) => mapTrophyRow(row as Record<string, unknown>)),
          );
        }
      }
    } finally {
      setStatsLoading(false);
    }
  }, []);

  return {
    stats,
    matchHistory,
    trophies,
    statsLoading,
    loadStatsForUser,
    resetStats,
  };
}
