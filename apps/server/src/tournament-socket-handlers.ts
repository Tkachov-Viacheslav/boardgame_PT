import { CLIENT_EVENT_SCHEMAS } from '@boardgame/shared';
import type { SupabaseBackendService } from './supabase-service';
import type { TournamentManager } from './tournament-manager';
import { bindValidatedEvent, type TypedSocket } from './socket-handler-utils';

export function registerTournamentSocketEvents(
  socket: TypedSocket,
  tournamentManager: TournamentManager,
  supabaseService?: SupabaseBackendService,
): void {
  socket.on(
    'tournament:create',
    bindValidatedEvent(
      socket,
      'tournament:create',
      CLIENT_EVENT_SCHEMAS['tournament:create'],
      async (payload) => {
        const authUser = payload.authToken
          ? await supabaseService?.verifyAuthToken(payload.authToken)
          : null;
        if (!socket.connected) {
          return { ok: false, code: 'SOCKET_DISCONNECTED', errorUk: 'Зʼєднання перервано' };
        }
        return tournamentManager.createTournament(socket, payload, authUser);
      },
    ),
  );

  socket.on(
    'tournament:join',
    bindValidatedEvent(
      socket,
      'tournament:join',
      CLIENT_EVENT_SCHEMAS['tournament:join'],
      async (payload) => {
        const authUser = payload.authToken
          ? await supabaseService?.verifyAuthToken(payload.authToken)
          : null;
        if (!socket.connected) {
          return { ok: false, code: 'SOCKET_DISCONNECTED', errorUk: 'Зʼєднання перервано' };
        }
        return tournamentManager.joinTournament(socket, payload, authUser);
      },
    ),
  );

  socket.on(
    'tournament:leave',
    bindValidatedEvent(socket, 'tournament:leave', CLIENT_EVENT_SCHEMAS['tournament:leave'], () =>
      tournamentManager.leaveTournament(socket.id),
    ),
  );

  socket.on(
    'tournament:start',
    bindValidatedEvent(socket, 'tournament:start', CLIENT_EVENT_SCHEMAS['tournament:start'], () =>
      tournamentManager.startTournament(socket.id),
    ),
  );

  socket.on(
    'tournament:startNextStage',
    bindValidatedEvent(
      socket,
      'tournament:startNextStage',
      CLIENT_EVENT_SCHEMAS['tournament:startNextStage'],
      () => tournamentManager.startNextStage(socket.id),
    ),
  );

  socket.on(
    'tournament:restart',
    bindValidatedEvent(
      socket,
      'tournament:restart',
      CLIENT_EVENT_SCHEMAS['tournament:restart'],
      () => tournamentManager.restartTournament(socket.id),
    ),
  );

  socket.on(
    'tournament:updateSettings',
    bindValidatedEvent(
      socket,
      'tournament:updateSettings',
      CLIENT_EVENT_SCHEMAS['tournament:updateSettings'],
      (payload) => tournamentManager.updateSettings(socket.id, payload),
    ),
  );

  socket.on(
    'tournament:setRole',
    bindValidatedEvent(
      socket,
      'tournament:setRole',
      CLIENT_EVENT_SCHEMAS['tournament:setRole'],
      (payload) => tournamentManager.setRole(socket.id, payload),
    ),
  );

  socket.on(
    'tournament:kickParticipant',
    bindValidatedEvent(
      socket,
      'tournament:kickParticipant',
      CLIENT_EVENT_SCHEMAS['tournament:kickParticipant'],
      (payload) => tournamentManager.kickParticipant(socket.id, payload),
    ),
  );

  socket.on(
    'tournament:updateNickname',
    bindValidatedEvent(
      socket,
      'tournament:updateNickname',
      CLIENT_EVENT_SCHEMAS['tournament:updateNickname'],
      (payload) => tournamentManager.updateNickname(socket.id, payload),
    ),
  );

  socket.on(
    'tournament:watchMatch',
    bindValidatedEvent(
      socket,
      'tournament:watchMatch',
      CLIENT_EVENT_SCHEMAS['tournament:watchMatch'],
      (payload) => tournamentManager.watchMatch(socket.id, payload),
    ),
  );

  socket.on(
    'tournament:move',
    bindValidatedEvent(
      socket,
      'tournament:move',
      CLIENT_EVENT_SCHEMAS['tournament:move'],
      (payload) => tournamentManager.applyMove(socket.id, payload),
    ),
  );

  socket.on(
    'tournament:resign',
    bindValidatedEvent(socket, 'tournament:resign', CLIENT_EVENT_SCHEMAS['tournament:resign'], () =>
      tournamentManager.resign(socket.id),
    ),
  );

  socket.on(
    'tournament:offerDraw',
    bindValidatedEvent(
      socket,
      'tournament:offerDraw',
      CLIENT_EVENT_SCHEMAS['tournament:offerDraw'],
      () => tournamentManager.offerDraw(socket.id),
    ),
  );

  socket.on(
    'tournament:respondDraw',
    bindValidatedEvent(
      socket,
      'tournament:respondDraw',
      CLIENT_EVENT_SCHEMAS['tournament:respondDraw'],
      (payload) => tournamentManager.respondDraw(socket.id, payload),
    ),
  );

  socket.on(
    'tournament:hostForfeitMatch',
    bindValidatedEvent(
      socket,
      'tournament:hostForfeitMatch',
      CLIENT_EVENT_SCHEMAS['tournament:hostForfeitMatch'],
      (payload) => tournamentManager.hostForfeitMatch(socket.id, payload),
    ),
  );

  socket.on(
    'tournament:reaction',
    bindValidatedEvent(
      socket,
      'tournament:reaction',
      CLIENT_EVENT_SCHEMAS['tournament:reaction'],
      (payload) => tournamentManager.sendReaction(socket.id, payload),
    ),
  );
}
