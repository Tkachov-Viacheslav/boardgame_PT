import type { GameId, RoomStateView, TournamentStateView } from '@boardgame/shared';
import {
  CATALOG_GAMES,
  formatTournamentBestOfUk,
  GAME_ICON_SRC,
  getRoomModeBadgesUk,
} from '@/lib/gameCatalog';

const CARD_WIDTH = 1200;
const CARD_HEIGHT = 675;

interface CardPalette {
  canvas: string;
  surface: string;
  table: string;
  border: string;
  textPrimary: string;
  textMuted: string;
  terracotta: string;
  olive: string;
  gold: string;
  goldBg: string;
  goldText: string;
  glow: string;
}

interface ShareCardModel {
  gameId: GameId;
  gameTitle: string;
  modeBadges: string[];
  heading: string;
  highlightBadge: string | null;
  subtitle: string | null;
  mascotSrc: string;
  accentKind: 'win' | 'draw' | 'loss';
  chipsLabel: string | null;
  chips: Array<{ label: string; value: string }>;
  footerRight: string;
}

function resolveCardPalette(isDark: boolean, accentKind: ShareCardModel['accentKind']): CardPalette {
  const glow =
    accentKind === 'win'
      ? isDark
        ? 'rgba(242, 193, 46, 0.18)'
        : 'rgba(242, 193, 46, 0.24)'
      : accentKind === 'draw'
        ? isDark
          ? 'rgba(103, 136, 94, 0.22)'
          : 'rgba(86, 112, 79, 0.18)'
        : isDark
          ? 'rgba(208, 102, 68, 0.16)'
          : 'rgba(196, 93, 62, 0.14)';

  if (isDark) {
    return {
      canvas: '#181411',
      surface: '#241E1A',
      table: '#2E2721',
      border: '#42382F',
      textPrimary: '#F2EADE',
      textMuted: '#A99A89',
      terracotta: '#D06644',
      olive: '#67885E',
      gold: '#F2C12E',
      goldBg: '#3A2E1E',
      goldText: '#DFB674',
      glow,
    };
  }

  return {
    canvas: '#F6F1E7',
    surface: '#FFFDF8',
    table: '#EAE0CE',
    border: '#E2D6C1',
    textPrimary: '#3A2C20',
    textMuted: '#7A6A58',
    terracotta: '#C45D3E',
    olive: '#56704F',
    gold: '#C78D24',
    goldBg: '#F5E8D0',
    goldText: '#8E652B',
    glow,
  };
}

function isDocumentDark(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.classList.contains('dark');
}

function resolveHostLabel(): string {
  if (typeof window !== 'undefined' && window.location?.host) {
    return window.location.host;
  }
  return 'pixeltable.space';
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 2_500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawWrappedCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): number {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current) lines.push(current);

  const clamped = lines.slice(0, maxLines);
  clamped.forEach((line, idx) => {
    const finalLine =
      idx === maxLines - 1 && lines.length > maxLines ? `${line.slice(0, -1)}…` : line;
    ctx.fillText(finalLine, centerX, startY + idx * lineHeight);
  });

  return startY + clamped.length * lineHeight;
}

function drawCardBackground(
  ctx: CanvasRenderingContext2D,
  palette: CardPalette,
): void {
  ctx.fillStyle = palette.canvas;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  const radial = ctx.createRadialGradient(
    CARD_WIDTH / 2,
    120,
    40,
    CARD_WIDTH / 2,
    240,
    560,
  );
  radial.addColorStop(0, palette.glow);
  radial.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Основна картка по центру
  drawRoundedRect(ctx, 44, 38, CARD_WIDTH - 88, CARD_HEIGHT - 76, 36);
  ctx.fillStyle = palette.surface;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = palette.border;
  ctx.stroke();
}

function drawHeaderRow(
  ctx: CanvasRenderingContext2D,
  model: ShareCardModel,
  palette: CardPalette,
  gameIcon: HTMLImageElement | null,
): void {
  const topY = 74;
  const leftX = 84;

  if (gameIcon) {
    ctx.save();
    drawRoundedRect(ctx, leftX, topY, 54, 54, 14);
    ctx.clip();
    ctx.drawImage(gameIcon, leftX, topY, 54, 54);
    ctx.restore();
    drawRoundedRect(ctx, leftX, topY, 54, 54, 14);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = palette.border;
    ctx.stroke();
  }

  const textX = gameIcon ? leftX + 70 : leftX;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = palette.textPrimary;
  ctx.font = '700 26px Literata, Georgia, serif';
  ctx.fillText(model.gameTitle, textX, topY + 2);

  if (model.modeBadges.length > 0) {
    ctx.fillStyle = palette.textMuted;
    ctx.font = '600 17px Manrope, system-ui, sans-serif';
    ctx.fillText(model.modeBadges.slice(0, 3).join(' · '), textX, topY + 34);
  }

  // Бейдж бренду справа
  const brandText = 'PIXEL TABLE SPACE';
  ctx.font = '800 15px Manrope, system-ui, sans-serif';
  const brandW = ctx.measureText(brandText).width + 36;
  const brandX = CARD_WIDTH - 84 - brandW;
  drawRoundedRect(ctx, brandX, topY + 8, brandW, 38, 19);
  ctx.fillStyle = palette.table;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.terracotta;
  ctx.fillText(brandText, brandX + brandW / 2, topY + 27);
}

function drawChipsRow(
  ctx: CanvasRenderingContext2D,
  model: ShareCardModel,
  palette: CardPalette,
  y: number,
): void {
  if (model.chips.length === 0) return;

  ctx.font = '700 17px Manrope, system-ui, sans-serif';
  const chipSpecs = model.chips.slice(0, 4).map((chip) => {
    const labelText = chip.label.length > 14 ? `${chip.label.slice(0, 13)}…` : chip.label;
    const labelW = ctx.measureText(labelText).width;
    const valW = ctx.measureText(chip.value).width;
    const totalW = labelW + valW + 46;
    return { labelText, value: chip.value, totalW, valW };
  });

  const gap = 14;
  const totalWidth =
    chipSpecs.reduce((acc, c) => acc + c.totalW, 0) + gap * (chipSpecs.length - 1);
  let cursorX = (CARD_WIDTH - totalWidth) / 2;

  if (model.chipsLabel) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.textMuted;
    ctx.font = '700 13px Manrope, system-ui, sans-serif';
    ctx.fillText(model.chipsLabel.toUpperCase(), CARD_WIDTH / 2, y - 22);
  }

  for (const chip of chipSpecs) {
    drawRoundedRect(ctx, cursorX, y, chip.totalW, 42, 14);
    ctx.fillStyle = palette.canvas;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = palette.border;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.textPrimary;
    ctx.font = '600 17px Manrope, system-ui, sans-serif';
    ctx.fillText(chip.labelText, cursorX + 16, y + 21);

    const pillW = Math.max(30, chip.valW + 16);
    const pillX = cursorX + chip.totalW - pillW - 8;
    drawRoundedRect(ctx, pillX, y + 7, pillW, 28, 9);
    ctx.fillStyle = palette.goldBg;
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = palette.goldText;
    ctx.font = '800 16px Manrope, system-ui, sans-serif';
    ctx.fillText(chip.value, pillX + pillW / 2, y + 21);

    cursorX += chip.totalW + gap;
  }
}

async function renderCardModelToBlob(
  model: ShareCardModel,
  isDark = isDocumentDark(),
): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;

  if (document.fonts?.ready) {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => window.setTimeout(resolve, 400)),
      ]);
    } catch {
      // Ігноруємо помилки завантаження шрифтів
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const palette = resolveCardPalette(isDark, model.accentKind);
  const [gameIcon, mascotImg] = await Promise.all([
    loadImageSafe(GAME_ICON_SRC[model.gameId]),
    loadImageSafe(model.mascotSrc),
  ]);

  drawCardBackground(ctx, palette);
  drawHeaderRow(ctx, model, palette, gameIcon);

  // Маскот по центру
  let cursorY = 158;
  if (mascotImg) {
    const mascotSize = 116;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      mascotImg,
      (CARD_WIDTH - mascotSize) / 2,
      cursorY,
      mascotSize,
      mascotSize,
    );
    ctx.restore();
    cursorY += mascotSize + 24;
  } else {
    cursorY += 36;
  }

  // Заголовок результату
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = palette.textPrimary;
  ctx.font = '700 54px Literata, Georgia, serif';
  ctx.fillText(model.heading, CARD_WIDTH / 2, cursorY);
  cursorY += 68;

  // Бейдж переможця / фіналу
  if (model.highlightBadge) {
    ctx.font = '700 22px Manrope, system-ui, sans-serif';
    const badgeW = Math.min(820, ctx.measureText(model.highlightBadge).width + 56);
    const badgeX = (CARD_WIDTH - badgeW) / 2;
    drawRoundedRect(ctx, badgeX, cursorY, badgeW, 48, 24);
    ctx.fillStyle = palette.canvas;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = model.accentKind === 'win' ? palette.gold : palette.border;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.textPrimary;
    ctx.fillText(model.highlightBadge, CARD_WIDTH / 2, cursorY + 24);
    cursorY += 64;
  }

  // Причина завершення
  if (model.subtitle) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = palette.textMuted;
    ctx.font = '500 22px Manrope, system-ui, sans-serif';
    cursorY = drawWrappedCenteredText(
      ctx,
      model.subtitle,
      CARD_WIDTH / 2,
      cursorY,
      900,
      30,
      2,
    );
  }

  // Серія / підсумок
  if (model.chips.length > 0) {
    drawChipsRow(ctx, model, palette, CARD_HEIGHT - 148);
  }

  // Футер
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.textMuted;
  ctx.font = '600 16px Manrope, system-ui, sans-serif';
  ctx.fillText(resolveHostLabel(), 84, CARD_HEIGHT - 68);

  ctx.textAlign = 'right';
  ctx.fillText(model.footerRight, CARD_WIDTH - 84, CARD_HEIGHT - 68);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

function buildGameCardModel(roomState: RoomStateView): ShareCardModel {
  const result = roomState.result;
  const gameTitle = CATALOG_GAMES[roomState.gameId]?.titleUk ?? roomState.gameId;
  const modeBadges = getRoomModeBadgesUk(roomState.gameId, roomState.gameConfig);
  const winner = result?.winnerId
    ? roomState.participants.find((p) => p.id === result.winnerId)
    : undefined;

  const isDraw = !result || result.status === 'draw';
  const isDurakLoser =
    !isDraw && roomState.gameId === 'durak' && result.loserId === roomState.me.id;
  const isPlayerLoser =
    !isDraw &&
    !isDurakLoser &&
    roomState.me.role === 'player' &&
    result.winnerId !== roomState.me.id;

  const heading = isDraw
    ? 'Нічия!'
    : isDurakLoser
      ? 'Ви залишились Дурнем!'
      : isPlayerLoser
        ? 'Партію завершено'
        : 'Перемога!';

  const mascotSrc = isDraw
    ? '/owls/memory/owl-1.png'
    : isDurakLoser
      ? '/stickers/owls/shock.png'
      : isPlayerLoser
        ? '/stickers/owls/sleep.png'
        : '/owls/memory/owl-6.png';

  const seriesLeaders = [...roomState.participants]
    .filter((p) => p.role === 'player' || (p.wins ?? 0) > 0)
    .sort((a, b) => (b.wins ?? 0) - (a.wins ?? 0));
  const hasSeries = seriesLeaders.some((p) => (p.wins ?? 0) > 0);

  return {
    gameId: roomState.gameId,
    gameTitle,
    modeBadges,
    heading,
    highlightBadge: !isDraw && winner ? `🏆 Переміг ${winner.nickname}` : null,
    subtitle: result?.reasonUk?.trim() || null,
    mascotSrc,
    accentKind: isDraw ? 'draw' : isDurakLoser || isPlayerLoser ? 'loss' : 'win',
    chipsLabel: hasSeries ? 'Рахунок серії' : null,
    chips: hasSeries
      ? seriesLeaders.map((p) => ({ label: p.nickname, value: String(p.wins ?? 0) }))
      : [],
    footerRight: `Кімната ${roomState.code}`,
  };
}

function buildTournamentCardModel(state: TournamentStateView): ShareCardModel {
  const gameTitle = CATALOG_GAMES[state.gameId]?.titleUk ?? state.gameId;
  const champion = state.championId
    ? state.participants.find((p) => p.id === state.championId)
    : undefined;
  const playerCount = state.participants.filter((p) => p.role === 'player').length;

  const lastRound = state.rounds[state.rounds.length - 1];
  const finalMatch = lastRound?.matches[0];
  const map = new Map(state.participants.map((p) => [p.id, p]));
  const playerA = finalMatch?.playerAId ? map.get(finalMatch.playerAId) : undefined;
  const playerB = finalMatch?.playerBId ? map.get(finalMatch.playerBId) : undefined;

  const finalSubtitle =
    playerA && playerB && finalMatch
      ? `Фінал: ${playerA.nickname} ${finalMatch.scoreA}:${finalMatch.scoreB} ${playerB.nickname}`
      : `Турнір на виліт · ${formatTournamentBestOfUk(state.bestOf)}`;

  return {
    gameId: state.gameId,
    gameTitle: `Турнір · ${gameTitle}`,
    modeBadges: [formatTournamentBestOfUk(state.bestOf), `${playerCount} учасників`],
    heading: champion ? 'Чемпіон турніру!' : 'Турнір завершено',
    highlightBadge: champion ? `👑 ${champion.nickname}` : null,
    subtitle: finalSubtitle,
    mascotSrc: '/owls/memory/owl-6.png',
    accentKind: 'win',
    chipsLabel: null,
    chips: [],
    footerRight: `Турнір ${state.code}`,
  };
}

export async function renderGameResultCardBlob(
  roomState: RoomStateView,
  isDark?: boolean,
): Promise<Blob | null> {
  return renderCardModelToBlob(buildGameCardModel(roomState), isDark);
}

export async function renderTournamentResultCardBlob(
  state: TournamentStateView,
  isDark?: boolean,
): Promise<Blob | null> {
  return renderCardModelToBlob(buildTournamentCardModel(state), isDark);
}
