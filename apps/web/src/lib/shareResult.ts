import type { RoomStateView, TournamentStateView } from '@boardgame/shared';
import { canUseNativeShare, copyTextToClipboard } from '@/lib/clipboard';
import {
  CATALOG_GAMES,
  formatTournamentBestOfUk,
  getRoomModeBadgesUk,
} from '@/lib/gameCatalog';

export interface ShareResultPayload {
  title: string;
  text: string;
  url: string;
}

export type ShareResultOutcome =
  | 'shared'
  | 'copied_image'
  | 'downloaded'
  | 'copied'
  | 'cancelled'
  | 'failed';

function resolveCurrentUrl(explicitUrl?: string): string {
  if (explicitUrl !== undefined) {
    return explicitUrl.trim();
  }
  if (typeof window !== 'undefined' && window.location?.href) {
    return window.location.href;
  }
  return '';
}

function formatSeriesLine(roomState: RoomStateView): string | null {
  const leaders = [...roomState.participants]
    .filter((p) => p.role === 'player' || (p.wins ?? 0) > 0)
    .sort((a, b) => (b.wins ?? 0) - (a.wins ?? 0));

  if (!leaders.some((p) => (p.wins ?? 0) > 0)) {
    return null;
  }

  const parts = leaders.slice(0, 6).map((p) => `${p.nickname} ${p.wins ?? 0}`);
  return `📊 Серія: ${parts.join(' — ')}`;
}

export function buildGameResultSharePayload(
  roomState: RoomStateView,
  explicitUrl?: string,
): ShareResultPayload {
  const gameTitle = CATALOG_GAMES[roomState.gameId]?.titleUk ?? roomState.gameId;
  const badges = getRoomModeBadgesUk(roomState.gameId, roomState.gameConfig);
  const modeSuffix = badges.length > 0 ? ` (${badges.slice(0, 2).join(', ')})` : '';
  const title = `PIXEL TABLE SPACE — ${gameTitle}`;

  const result = roomState.result;
  const winner = result?.winnerId
    ? roomState.participants.find((p) => p.id === result.winnerId)
    : undefined;

  const lines: string[] = [`🎲 ${title}${modeSuffix}`];

  if (!result || result.status === 'draw') {
    lines.push('🤝 Нічия!');
  } else if (winner) {
    lines.push(`🏆 Переміг ${winner.nickname}!`);
  } else {
    lines.push('🏁 Партію завершено!');
  }

  const reason = result?.reasonUk?.trim();
  if (reason) {
    lines.push(reason);
  }

  const seriesLine = formatSeriesLine(roomState);
  if (seriesLine) {
    lines.push(seriesLine);
  }

  return {
    title,
    text: lines.join('\n'),
    url: resolveCurrentUrl(explicitUrl),
  };
}

function formatFinalMatchLine(state: TournamentStateView): string | null {
  const lastRound = state.rounds[state.rounds.length - 1];
  const finalMatch = lastRound?.matches[0];
  if (!finalMatch || !finalMatch.playerAId || !finalMatch.playerBId) {
    return null;
  }

  const participantsMap = new Map(state.participants.map((p) => [p.id, p]));
  const playerA = participantsMap.get(finalMatch.playerAId);
  const playerB = participantsMap.get(finalMatch.playerBId);
  if (!playerA || !playerB) {
    return null;
  }

  return `⚔️ Фінал: ${playerA.nickname} ${finalMatch.scoreA}:${finalMatch.scoreB} ${playerB.nickname}`;
}

export function buildTournamentResultSharePayload(
  state: TournamentStateView,
  explicitUrl?: string,
): ShareResultPayload {
  const gameTitle = CATALOG_GAMES[state.gameId]?.titleUk ?? state.gameId;
  const bestOfLabel = formatTournamentBestOfUk(state.bestOf);
  const title = `PIXEL TABLE SPACE — Турнір «${gameTitle}»`;

  const champion = state.championId
    ? state.participants.find((p) => p.id === state.championId)
    : undefined;
  const playerCount = state.participants.filter((p) => p.role === 'player').length;

  const lines: string[] = [`🏆 ${title} (${bestOfLabel})`];

  if (champion) {
    lines.push(`👑 Чемпіон — ${champion.nickname}!`);
  } else {
    lines.push('🏁 Турнір завершено');
  }

  const finalLine = formatFinalMatchLine(state);
  if (finalLine) {
    lines.push(finalLine);
  }

  if (playerCount > 0) {
    lines.push(`👥 Учасників: ${playerCount}`);
  }

  return {
    title,
    text: lines.join('\n'),
    url: resolveCurrentUrl(explicitUrl),
  };
}

export async function shareTextResult(
  payload: ShareResultPayload,
): Promise<ShareResultOutcome> {
  if (canUseNativeShare()) {
    try {
      const shareData: ShareData = payload.url
        ? { title: payload.title, text: payload.text, url: payload.url }
        : { title: payload.title, text: payload.text };
      await navigator.share(shareData);
      return 'shared';
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
    }
  }

  const clipboardText = payload.url ? `${payload.text}\n🔗 ${payload.url}` : payload.text;
  const copied = await copyTextToClipboard(clipboardText);
  return copied ? 'copied' : 'failed';
}

function triggerBlobDownload(blob: Blob, fileName: string): boolean {
  if (
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return false;
  }

  try {
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1_500);
    return true;
  } catch {
    return false;
  }
}

export async function shareResultWithImage(params: {
  payload: ShareResultPayload;
  imageBlob: Blob | null;
  fileName: string;
}): Promise<ShareResultOutcome> {
  const { payload, imageBlob, fileName } = params;

  if (imageBlob) {
    if (canUseNativeShare() && typeof File !== 'undefined') {
      try {
        const file = new File([imageBlob], fileName, { type: 'image/png' });
        const canShareFiles =
          typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
        if (canShareFiles) {
          await navigator.share({
            files: [file],
            title: payload.title,
            text: payload.text,
          });
          return 'shared';
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') {
          return 'cancelled';
        }
      }
    }

    if (
      typeof window !== 'undefined' &&
      window.isSecureContext &&
      typeof navigator !== 'undefined' &&
      typeof navigator.clipboard?.write === 'function' &&
      typeof ClipboardItem !== 'undefined'
    ) {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': imageBlob })]);
        return 'copied_image';
      } catch {
        // Якщо буфер обміну заборонив запис картинки — зберігаємо PNG-файл
      }
    }

    if (triggerBlobDownload(imageBlob, fileName)) {
      return 'downloaded';
    }
  }

  return shareTextResult(payload);
}
