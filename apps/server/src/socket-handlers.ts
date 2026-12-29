import { CLIENT_EVENT_SCHEMAS } from '@boardgame/shared';
import type { PresenceManager } from './presence-manager';
import type { RoomManager } from './room-manager';
import type { SupabaseBackendService } from './supabase-service';
import type { TournamentManager } from './tournament-manager';
import {
  bindValidatedEvent,
  withVerifiedAuthUser,
  type TypedServer,
  type TypedSocket,
} from './socket-handler-utils';
import { registerTournamentSocketEvents } from './tournament-socket-handlers';

export function registerSocketHandlers(
  io: TypedServer,
  roomManager: RoomManager,
  supabaseService?: SupabaseBackendService,
  tournamentManager?: TournamentManager,
  presenceManager?: PresenceManager,
): void {
  io.on('connection', (socket: TypedSocket) => {
    socket.on(
      'room:create',
      bindValidatedEvent(
        socket,
        'room:create',
        CLIENT_EVENT_SCHEMAS['room:create'],
        (payload) =>
          withVerifiedAuthUser(socket, payload.authToken, supabaseService, (authUser) =>
            roomManager.createRoom(socket, payload, authUser),
          ),
      ),
    );

    socket.on(
      'room:join',
      bindValidatedEvent(
        socket,
        'room:join',
        CLIENT_EVENT_SCHEMAS['room:join'],
        (payload) =>
          withVerifiedAuthUser(socket, payload.authToken, supabaseService, (authUser) =>
            roomManager.joinRoom(socket, payload, authUser),
          ),
      ),
    );

    socket.on(
      'room:leave',
      bindValidatedEvent(socket, 'room:leave', CLIENT_EVENT_SCHEMAS['room:leave'], () =>
        roomManager.leaveRoom(socket.id),
      ),
    );

    socket.on(
      'game:start',
      bindValidatedEvent(socket, 'game:start', CLIENT_EVENT_SCHEMAS['game:start'], () =>
        roomManager.startGame(socket.id),
      ),
    );

    socket.on(
      'game:restart',
      bindValidatedEvent(socket, 'game:restart', CLIENT_EVENT_SCHEMAS['game:restart'], () =>
        roomManager.restartGame(socket.id),
      ),
    );

    socket.on(
      'game:rematch',
      bindValidatedEvent(socket, 'game:rematch', CLIENT_EVENT_SCHEMAS['game:rematch'], () =>
        roomManager.rematchGame(socket.id),
      ),
    );

    socket.on(
      'game:respondRematch',
      bindValidatedEvent(
        socket,
        'game:respondRematch',
        CLIENT_EVENT_SCHEMAS['game:respondRematch'],
        (payload) => roomManager.respondRematch(socket.id, payload),
      ),
    );

    socket.on(
      'game:move',
      bindValidatedEvent(socket, 'game:move', CLIENT_EVENT_SCHEMAS['game:move'], (payload) =>
        roomManager.applyMove(socket.id, payload),
      ),
    );

    socket.on(
      'host:togglePause',
      bindValidatedEvent(socket, 'host:togglePause', CLIENT_EVENT_SCHEMAS['host:togglePause'], () =>
        roomManager.togglePause(socket.id),
      ),
    );

    socket.on(
      'host:forceSkip',
      bindValidatedEvent(socket, 'host:forceSkip', CLIENT_EVENT_SCHEMAS['host:forceSkip'], () =>
        roomManager.forceSkip(socket.id),
      ),
    );

    socket.on(
      'host:setRole',
      bindValidatedEvent(socket, 'host:setRole', CLIENT_EVENT_SCHEMAS['host:setRole'], (payload) =>
        roomManager.setRole(socket.id, payload),
      ),
    );

    socket.on(
      'host:transferHost',
      bindValidatedEvent(socket, 'host:transferHost', CLIENT_EVENT_SCHEMAS['host:transferHost'], (payload) =>
        roomManager.transferHost(socket.id, payload),
      ),
    );

    socket.on(
      'host:kickParticipant',
      bindValidatedEvent(
        socket,
        'host:kickParticipant',
        CLIENT_EVENT_SCHEMAS['host:kickParticipant'],
        (payload) => roomManager.kickParticipant(socket.id, payload),
      ),
    );

    socket.on(
      'host:updateSettings',
      bindValidatedEvent(socket, 'host:updateSettings', CLIENT_EVENT_SCHEMAS['host:updateSettings'], (payload) =>
        roomManager.updateSettings(socket.id, payload),
      ),
    );

    socket.on(
      'game:resign',
      bindValidatedEvent(socket, 'game:resign', CLIENT_EVENT_SCHEMAS['game:resign'], () =>
        roomManager.resignGame(socket.id),
      ),
    );

    socket.on(
      'game:offerDraw',
      bindValidatedEvent(socket, 'game:offerDraw', CLIENT_EVENT_SCHEMAS['game:offerDraw'], () =>
        roomManager.offerDraw(socket.id),
      ),
    );

    socket.on(
      'game:respondDraw',
      bindValidatedEvent(socket, 'game:respondDraw', CLIENT_EVENT_SCHEMAS['game:respondDraw'], (payload) =>
        roomManager.respondDraw(socket.id, payload),
      ),
    );

    socket.on(
      'room:reaction',
      bindValidatedEvent(socket, 'room:reaction', CLIENT_EVENT_SCHEMAS['room:reaction'], (payload) =>
        roomManager.sendReaction(socket.id, payload),
      ),
    );

    socket.on(
      'room:updateNickname',
      bindValidatedEvent(
        socket,
        'room:updateNickname',
        CLIENT_EVENT_SCHEMAS['room:updateNickname'],
        (payload) => roomManager.updateNickname(socket.id, payload),
      ),
    );

    socket.on(
      'room:selectTeam',
      bindValidatedEvent(
        socket,
        'room:selectTeam',
        CLIENT_EVENT_SCHEMAS['room:selectTeam'],
        (payload) => roomManager.selectTeam(socket.id, payload),
      ),
    );

    socket.on(
      'room:toggleNextGameQueue',
      bindValidatedEvent(
        socket,
        'room:toggleNextGameQueue',
        CLIENT_EVENT_SCHEMAS['room:toggleNextGameQueue'],
        () => roomManager.toggleNextGameQueue(socket.id),
      ),
    );

    socket.on(
      'room:joinGame',
      bindValidatedEvent(
        socket,
        'room:joinGame',
        CLIENT_EVENT_SCHEMAS['room:joinGame'],
        () => roomManager.joinGame(socket.id),
      ),
    );

    socket.on(
      'host:draftNextPlayers',
      bindValidatedEvent(
        socket,
        'host:draftNextPlayers',
        CLIENT_EVENT_SCHEMAS['host:draftNextPlayers'],
        () => roomManager.draftNextPlayers(socket.id),
      ),
    );

    socket.on(
      'host:addBot',
      bindValidatedEvent(
        socket,
        'host:addBot',
        CLIENT_EVENT_SCHEMAS['host:addBot'],
        (payload) => roomManager.addBot(socket.id, payload),
      ),
    );

    socket.on(
      'host:updateBot',
      bindValidatedEvent(
        socket,
        'host:updateBot',
        CLIENT_EVENT_SCHEMAS['host:updateBot'],
        (payload) => roomManager.updateBot(socket.id, payload),
      ),
    );

    if (tournamentManager) {
      registerTournamentSocketEvents(socket, tournamentManager, supabaseService);
    }

    if (presenceManager) {
      socket.on(
        'presence:auth',
        bindValidatedEvent(
          socket,
          'presence:auth',
          CLIENT_EVENT_SCHEMAS['presence:auth'],
          (payload) =>
            withVerifiedAuthUser(socket, payload.authToken, supabaseService, (authUser) => {
              if (!authUser) {
                return {
                  ok: false,
                  code: 'AUTH_INVALID',
                  errorUk: 'Не вдалося підтвердити авторизацію',
                };
              }
              return presenceManager.registerAuthenticatedSocket(socket, {
                userId: authUser.userId,
                nickname: payload.nickname?.trim() || 'Гравець',
                avatarUrl: authUser.avatarUrl,
              });
            }),
        ),
      );

      socket.on(
        'presence:subscribe',
        bindValidatedEvent(
          socket,
          'presence:subscribe',
          CLIENT_EVENT_SCHEMAS['presence:subscribe'],
          (payload) => presenceManager.subscribe(socket, payload.userIds),
        ),
      );

      socket.on(
        'invite:send',
        bindValidatedEvent(
          socket,
          'invite:send',
          CLIENT_EVENT_SCHEMAS['invite:send'],
          (payload) => presenceManager.sendRoomInvite(socket.id, payload),
        ),
      );

      socket.on(
        'pet:visit',
        bindValidatedEvent(
          socket,
          'pet:visit',
          CLIENT_EVENT_SCHEMAS['pet:visit'],
          (payload) => presenceManager.sendPetVisit(socket.id, payload),
        ),
      );
    }

    socket.on('disconnect', () => {
      roomManager.handleDisconnect(socket.id);
      tournamentManager?.handleDisconnect(socket.id);
      presenceManager?.handleDisconnect(socket.id);
    });
  });
}
