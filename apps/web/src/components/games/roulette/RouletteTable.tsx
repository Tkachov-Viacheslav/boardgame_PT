'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type {
  AckResponse,
  RouletteBet,
  RouletteBetKind,
  RouletteMove,
  RouletteView,
} from '@boardgame/shared';
import { ROULETTE_SPIN_DURATION_MS } from '@boardgame/shared';
import type { GameTableSlotProps } from '@/components/games/GameTableSlot';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import { GAME_ICON_SRC } from '@/lib/gameCatalog';
import { playRouletteChip, playRouletteResult, playRouletteSpin } from '@/lib/sound';

const RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const WHEEL_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const NUMBER_ROWS = [
  [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36],
  [2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32, 35],
  [1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 31, 34],
];
const CHIP_VALUES = [10, 25, 50, 100, 250, 500, 1000];

interface BetDraft {
  kind: RouletteBetKind;
  choice: string | number;
}

function isRouletteView(value: unknown): value is RouletteView {
  return value !== null && typeof value === 'object' && 'players' in value && 'history' in value;
}

function choiceLabel(kind: RouletteBetKind, choice: string | number): string {
  if (kind === 'number') return `число ${choice}`;
  if (kind === 'color') return choice === 'red' ? 'червоне' : 'чорне';
  if (kind === 'column') return `${choice}-а колонка`;
  if (kind === 'parity') {
    if (choice === 'odd') return 'непарне';
    if (choice === 'even') return 'парне';
    return choice === 'low' ? '1–18' : '19–36';
  }
  return `${choice}-а дюжина`;
}

function getChoiceLabel(bet: BetDraft | null): string {
  return bet ? choiceLabel(bet.kind, bet.choice) : 'Оберіть зону на столі';
}

function makeWheelGradient(): string {
  const segments = WHEEL_ORDER.map((number, index) => {
    const color = number === 0 ? '#56704f' : RED_NUMBERS.has(number) ? '#bd4034' : '#25231f';
    const start = (index * 360) / 37;
    const end = ((index + 1) * 360) / 37;
    return `${color} ${start}deg ${end}deg`;
  });
  return `conic-gradient(${segments.join(',')})`;
}

function getWheelTargetDegrees(currentDegrees: number, number: number): number {
  const index = WHEEL_ORDER.indexOf(number);
  const segmentCenter = ((index + 0.5) * 360) / WHEEL_ORDER.length;
  const targetAngle = (360 - segmentCenter) % 360;
  const currentAngle = ((currentDegrees % 360) + 360) % 360;
  const alignment = (targetAngle - currentAngle + 360) % 360;
  return currentDegrees + 5 * 360 + alignment;
}

function RouletteWheel({
  degrees,
  stickerDegrees,
  stickerSpinning,
}: {
  degrees: number;
  stickerDegrees: number;
  stickerSpinning: boolean;
}): React.JSX.Element {
  return (
    <div className="relative mx-auto h-[218px] w-[218px] shrink-0 sm:h-[260px] sm:w-[260px]">
      <span className="absolute left-1/2 top-0 z-20 -translate-x-1/2 border-x-[9px] border-t-[17px] border-x-transparent border-t-[#F2CF72] drop-shadow-md" />
      <div
        className="absolute inset-2 rounded-full border-[10px] border-[#8F6A4A] shadow-[0_9px_20px_rgba(23,30,20,0.4),inset_0_0_0_4px_#E9D9B7] transition-transform duration-[3000ms] [transition-timing-function:cubic-bezier(0.12,0.74,0.15,1)] motion-reduce:transition-none sm:inset-3"
        style={{
          background: makeWheelGradient(),
          transform: `rotate(${degrees}deg)`,
        }}
      >
        {WHEEL_ORDER.map((number, numberIndex) => {
          const angle = ((numberIndex + 0.5) * 360) / 37;
          const radius = 42;
          return (
            <span
              key={number}
              className="absolute w-6 -translate-x-1/2 -translate-y-1/2 text-center text-[8px] font-black leading-none text-[#FFF8E9] drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)] sm:text-[9px]"
              style={{ left: `${50 + Math.sin((angle * Math.PI) / 180) * radius}%`, top: `${50 - Math.cos((angle * Math.PI) / 180) * radius}%` }}
            >
              {number}
            </span>
          );
        })}
        <div className="absolute inset-[31%] flex items-center justify-center rounded-full border-[6px] border-[#D5BF9E] bg-[radial-gradient(circle_at_35%_30%,#9B7250,#583B2A_68%,#30251D)] shadow-inner">
          <div
            className={`h-10 w-10 overflow-hidden rounded-full shadow-lg sm:h-12 sm:w-12 ${stickerSpinning ? 'transition-transform duration-[3000ms] [transition-timing-function:cubic-bezier(0.12,0.74,0.15,1)]' : ''}`}
            style={{ transform: `rotate(${stickerDegrees}deg)` }}
          >
            <AdaptiveImage
              src={GAME_ICON_SRC.roulette}
              alt=""
              width={52}
              height={52}
              sizes="52px"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </div>
      <span className="absolute -right-1 top-[48%] z-20 h-3 w-3 rounded-full border-2 border-white bg-[#F2CF72] shadow" />
    </div>
  );
}

function BetCell({
  children,
  selected,
  className = '',
  onClick,
}: {
  children: ReactNode;
  selected: boolean;
  className?: string;
  onClick: () => void;
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex min-h-9 items-center justify-center border border-[#E6D8B7] text-[10px] font-bold text-white transition hover:brightness-125 active:scale-95 dark:border-[#6F654E] sm:min-h-11 sm:text-xs ${className} ${selected ? 'z-10 outline outline-2 outline-[#F2CF72] outline-offset-[-3px]' : ''}`}
    >
      {children}
    </button>
  );
}

function RouletteBettingLayout({
  draft,
  disabled,
  onSelect,
}: {
  draft: BetDraft | null;
  disabled: boolean;
  onSelect: (kind: RouletteBetKind, choice: string | number) => void;
}): React.JSX.Element {
  const select = (kind: RouletteBetKind, choice: string | number): (() => void) =>
    () => onSelect(kind, choice);
  return (
    <div className={`overflow-x-auto rounded-xl border-2 border-[#D6E0CF] bg-[#173D2B] p-1.5 shadow-inner dark:border-[#3D5C49] sm:p-2 ${disabled ? 'pointer-events-none opacity-75' : ''}`}>
      <div className="min-w-[390px] sm:min-w-[560px]">
        <div className="grid grid-cols-[30px_repeat(12,minmax(0,1fr))_34px]">
          <BetCell className="row-span-3 bg-[#56704F] text-base sm:text-lg" selected={draft?.kind === 'number' && draft.choice === 0} onClick={select('number', 0)}>0</BetCell>
          {NUMBER_ROWS.map((row, rowIndex) => row.map((number) => (
            <BetCell
              key={number}
              selected={(draft?.kind === 'number' && draft.choice === number) || (draft?.kind === 'column' && draft.choice === rowIndex + 1) || (draft?.kind === 'dozen' && draft.choice === Math.ceil(number / 12))}
              className={RED_NUMBERS.has(number) ? 'bg-[#A9302A]' : 'bg-[#25231F]'}
              onClick={select('number', number)}
            >
              {number}
            </BetCell>
          )).concat(
            <BetCell key={`column-${rowIndex}`} selected={draft?.kind === 'column' && draft.choice === rowIndex + 1} className="bg-[#31573D] text-[9px] sm:text-[10px]" onClick={select('column', rowIndex + 1)}>×2</BetCell>,
          ))}
        </div>
        <div className="grid grid-cols-[30px_repeat(12,minmax(0,1fr))_34px]">
          <span aria-hidden="true" />
          {[1, 2, 3].map((dozen) => <BetCell key={`box-${dozen}`} selected={draft?.kind === 'dozen' && draft.choice === dozen} className="col-span-4 min-h-8 bg-[#31573D] text-[10px] uppercase sm:min-h-9 sm:text-xs" onClick={select('dozen', dozen)}>{dozen}-а дюжина · ×2</BetCell>)}
          <span aria-hidden="true" />
        </div>
        <div className="grid grid-cols-6">
          <BetCell selected={draft?.kind === 'parity' && draft.choice === 'low'} className="bg-[#31573D]" onClick={select('parity', 'low')}>1–18</BetCell>
          <BetCell selected={draft?.kind === 'parity' && draft.choice === 'even'} className="bg-[#31573D]" onClick={select('parity', 'even')}>Парне</BetCell>
          <BetCell selected={draft?.kind === 'color' && draft.choice === 'red'} className="bg-[#31573D]" onClick={select('color', 'red')}><span className="h-4 w-7 rotate-45 border border-white bg-[#B94034]" /></BetCell>
          <BetCell selected={draft?.kind === 'color' && draft.choice === 'black'} className="bg-[#31573D]" onClick={select('color', 'black')}><span className="h-4 w-7 rotate-45 border border-white bg-[#25231F]" /></BetCell>
          <BetCell selected={draft?.kind === 'parity' && draft.choice === 'odd'} className="bg-[#31573D]" onClick={select('parity', 'odd')}>Непарне</BetCell>
          <BetCell selected={draft?.kind === 'parity' && draft.choice === 'high'} className="bg-[#31573D]" onClick={select('parity', 'high')}>19–36</BetCell>
        </div>
        <p className="mt-1.5 text-center text-[10px] font-medium text-white/80">Виплата (зі ставкою): число ×3 · колір, парність, 1–18 / 19–36 ×1,5 · дюжина та колонка ×2</p>
      </div>
    </div>
  );
}

function PlayerAndHistory({ view, isSpinning }: { view: RouletteView; isSpinning: boolean }): React.JSX.Element {
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const settlingSpin = isSpinning ? view.history[view.history.length - 1] : null;
  const displayedPlayers = view.players.map((player) => {
    const bet = settlingSpin?.bets.find((entry) => entry.playerId === player.id);
    return bet ? { ...player, chips: player.chips - bet.payout + bet.stake } : player;
  });
  const visibleHistory = isSpinning ? view.history.slice(0, -1) : view.history;
  const selectedPlayer = displayedPlayers.find((player) => player.id === selectedPlayerId) ?? displayedPlayers[0];
  const playerHistory = visibleHistory.map((spin) => {
    const bet = spin.bets.find((entry) => entry.playerId === selectedPlayer?.id);
    return { spin, bet, net: bet ? (bet.won ? bet.payout - bet.stake : -bet.stake) : 0 };
  });
  const gains = playerHistory.reduce((total, row) => total + Math.max(row.net, 0), 0);
  const losses = playerHistory.reduce((total, row) => total + Math.max(-row.net, 0), 0);
  return (
    <aside className="grid gap-3 sm:grid-cols-2 lg:flex lg:flex-col">
      <section className="rounded-2xl border border-borderWarm bg-surface p-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-textMuted">Гравці · фішки</h2>
        <ul className="mt-2 space-y-2">{displayedPlayers.map((player) => <li key={player.id}><button type="button" aria-pressed={selectedPlayer?.id === player.id} onClick={() => setSelectedPlayerId(player.id)} className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition ${selectedPlayer?.id === player.id ? 'bg-olive/15 ring-1 ring-olive/40' : 'bg-canvas hover:bg-table/70'} ${player.isActiveTurn ? 'ring-1 ring-olive/30' : ''}`}><span className="min-w-0 truncate text-sm font-semibold text-textPrimary">{player.nickname}{player.isRemoved ? ' · вийшов' : player.hasActed ? ' · готово' : ''}</span><span className="shrink-0 text-xs font-bold text-olive dark:text-[#A4C89A]">{player.chips.toLocaleString('uk-UA')} фішок</span></button></li>)}</ul>
      </section>
      <section className="rounded-2xl border border-borderWarm bg-surface p-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-textMuted">Історія рулетки</h2>
        <div className="mt-2 flex min-h-8 flex-wrap gap-1.5">{visibleHistory.slice().reverse().map((spin) => <span key={spin.round} title={`Раунд ${spin.round}`} className={`flex h-8 w-8 items-center justify-center rounded-md text-xs font-bold text-white ${spin.color === 'red' ? 'bg-[#B94034]' : spin.color === 'black' ? 'border border-black/15 bg-[#25231F] dark:border-white/25' : 'bg-olive'}`}>{spin.number}</span>)}</div>
        {visibleHistory.length === 0 && <p className="mt-2 text-xs text-textMuted">Результатів поки немає</p>}
      </section>
      <section className="rounded-2xl border border-borderWarm bg-surface p-3 sm:col-span-2 lg:col-span-1">
        <h2 className="text-xs font-bold uppercase tracking-wider text-textMuted">Історія гравця · {selectedPlayer?.nickname ?? '—'}</h2>
        <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[11px] text-textMuted">
          <p className="rounded-lg bg-canvas px-1 py-2">Втратив<strong className="mt-0.5 block text-terracotta">−{losses.toLocaleString('uk-UA')}</strong></p>
          <p className="rounded-lg bg-canvas px-1 py-2">У плюсі<strong className="mt-0.5 block text-olive dark:text-[#A4C89A]">+{gains.toLocaleString('uk-UA')}</strong></p>
          <p className="rounded-lg bg-canvas px-1 py-2">Баланс<strong className="mt-0.5 block text-textPrimary">{(selectedPlayer?.chips ?? 0).toLocaleString('uk-UA')}</strong></p>
        </div>
        <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-xs text-textPrimary">
          {playerHistory.slice().reverse().map(({ spin, bet, net }) => <li key={spin.round} className="flex justify-between gap-2"><span>Раунд {spin.round}: {spin.number} · {spin.color === 'green' ? 'зелений' : spin.color === 'red' ? 'червоний' : 'чорний'}{bet ? ` · ${choiceLabel(bet.kind, bet.choice)}` : ' · без ставки'}</span><strong className={net > 0 ? 'text-olive dark:text-[#A4C89A]' : net < 0 ? 'text-terracotta' : ''}>{net > 0 ? '+' : ''}{net}</strong></li>)}
        </ul>
      </section>
    </aside>
  );
}

function StakeAction({
  canBet,
  chips,
  disabled,
  draft,
  lastBet,
  onMove,
}: {
  canBet: boolean;
  chips: number;
  disabled: boolean;
  draft: BetDraft | null;
  lastBet: RouletteBet | null;
  onMove: (move: RouletteMove) => Promise<AckResponse>;
}): React.JSX.Element {
  const [stake, setStake] = useState(50);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const availableChips = CHIP_VALUES.filter((value) => value <= chips);
  if (chips >= 10 && !availableChips.includes(chips)) availableChips.push(chips);

  const submit = async (move: RouletteMove): Promise<void> => {
    setSubmitting(true);
    setError(null);
    if (move.type === 'bet') playRouletteChip();
    try {
      const response = await onMove(move);
      if (!response.ok) setError(response.errorUk ?? 'Не вдалося виконати хід');
    } catch {
      setError('Помилка зʼєднання при надсиланні ходу');
    } finally {
      setSubmitting(false);
    }
  };

  const locked = disabled || !canBet || submitting;
  const shownStake = Math.min(stake, chips);
  return (
    <div className="rounded-2xl border border-borderWarm bg-surface/95 p-3 shadow-sm sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><p className="text-xs font-bold uppercase tracking-wider text-textMuted">Ставка</p><p className="mt-0.5 text-sm font-bold text-textPrimary">{getChoiceLabel(draft)} · {shownStake} фішок</p></div>
        <div className="flex items-center gap-2">{availableChips.map((value) => <button key={value} type="button" disabled={locked} onClick={() => { setStake(value); playRouletteChip(); }} className={`relative flex h-10 w-10 items-center justify-center rounded-full border-[3px] text-[10px] font-black shadow-sm transition hover:-translate-y-0.5 disabled:opacity-40 sm:h-11 sm:w-11 ${stake === value ? 'ring-2 ring-[#F2CF72] ring-offset-1 dark:ring-offset-surface' : ''} ${value === 10 ? 'border-white bg-[#C23D83] text-white' : value === 25 ? 'border-white bg-[#1688A6] text-white' : value === 50 ? 'border-white bg-[#315EC6] text-white' : value === 100 ? 'border-white bg-[#7845A6] text-white' : value === 250 ? 'border-white bg-[#A93A34] text-white' : value === 500 ? 'border-white bg-[#34443B] text-white' : 'border-white bg-[#C99535] text-white'}`}>{value}</button>)}</div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={locked || !draft || chips < 10} onClick={() => { if (draft) void submit({ type: 'bet', ...draft, stake: shownStake }); }} className="min-h-11 flex-1 rounded-xl bg-terracotta px-5 py-2.5 text-sm font-bold text-onAccent shadow transition hover:bg-terracottaHover disabled:cursor-not-allowed disabled:opacity-45">Поставити {draft ? `${shownStake} на ${getChoiceLabel(draft)}` : 'ставку'}</button>
        <button type="button" disabled={locked || !draft || chips < 10} onClick={() => { if (draft) void submit({ type: 'bet', ...draft, stake: chips }); }} className="min-h-11 rounded-xl border border-terracotta/50 bg-canvas px-4 py-2 text-sm font-bold text-textPrimary transition hover:bg-table disabled:cursor-not-allowed disabled:opacity-45">All in</button>
        <button type="button" disabled={locked || !lastBet || lastBet.stake > chips} onClick={() => { if (lastBet) void submit({ type: 'bet', kind: lastBet.kind, choice: lastBet.choice, stake: lastBet.stake }); }} className="min-h-11 rounded-xl border border-olive/50 bg-canvas px-4 py-2 text-sm font-bold text-textPrimary transition hover:bg-table disabled:cursor-not-allowed disabled:opacity-45">Let it ride</button>
        <button type="button" disabled={locked} onClick={() => void submit({ type: 'skip' })} className="min-h-11 rounded-xl border border-borderWarm bg-canvas/60 px-4 py-2 text-sm font-semibold text-textPrimary transition hover:bg-table disabled:cursor-not-allowed disabled:opacity-45">Пас</button>
      </div>
      {error && <p role="alert" className="mt-2 text-xs font-semibold text-terracotta">{error}</p>}
      {chips < 10 && canBet && <p className="mt-2 text-xs text-textMuted">Мінімальна ставка — 10 фішок. Можна пропустити хід.</p>}
    </div>
  );
}

export function RouletteTable({ roomState, onMove, onRouletteSpinComplete }: GameTableSlotProps): React.JSX.Element {
  const view = isRouletteView(roomState.gameView) ? roomState.gameView : null;
  const [draft, setDraft] = useState<BetDraft | null>(null);
  const [wheelDegrees, setWheelDegrees] = useState(0);
  const [stickerDegrees, setStickerDegrees] = useState(0);
  const [stickerSpinning, setStickerSpinning] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const previousRound = useRef(0);
  const spinAnimatingRef = useRef(false);
  const lastSpin = view?.history[view.history.length - 1] ?? null;
  const latestSpinRound = lastSpin?.round ?? 0;
  const latestSpinNumber = lastSpin?.number ?? null;
  const ownSettledBet = lastSpin?.bets.find((bet) => bet.playerId === roomState.me.id);
  const latestSpinWon = ownSettledBet ? ownSettledBet.won : null;
  const displayedSpin = isSpinning ? view?.history[view.history.length - 2] ?? null : lastSpin;
  const self = view?.players.find((player) => player.id === roomState.me.id);
  const displayedChips = isSpinning && ownSettledBet && self
    ? self.chips - ownSettledBet.payout + ownSettledBet.stake
    : self?.chips ?? 0;
  const activeName = view?.players.find((player) => player.id === view.activePlayerId)?.nickname;
  const isDisabled = roomState.isPaused || roomState.status !== 'playing' || Boolean(view?.result) || isSpinning;

  useLayoutEffect(() => {
    if (!latestSpinRound || latestSpinRound === previousRound.current) return;
    previousRound.current = latestSpinRound;
    spinAnimatingRef.current = true;
    setIsSpinning(true);
    setStickerSpinning(true);
    setStickerDegrees((degrees) => degrees + 1080);
    setWheelDegrees((degrees) => getWheelTargetDegrees(degrees, latestSpinNumber ?? 0));
    playRouletteSpin();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => {
      setIsSpinning(false);
      spinAnimatingRef.current = false;
      setStickerDegrees(0);
      setStickerSpinning(false);
      if (latestSpinWon !== null) playRouletteResult(latestSpinWon);
    }, reducedMotion ? 0 : ROULETTE_SPIN_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [latestSpinNumber, latestSpinRound, latestSpinWon]);

  useEffect(() => {
    if (
      roomState.status === 'finished' &&
      latestSpinRound === previousRound.current &&
      !spinAnimatingRef.current
    ) {
      onRouletteSpinComplete?.();
    }
  }, [isSpinning, latestSpinRound, onRouletteSpinComplete, roomState.status]);

  if (!view) return <div className="flex flex-1 items-center justify-center text-sm text-textMuted">Завантаження рулетки…</div>;

  const selectBet = (kind: RouletteBetKind, choice: string | number): void => {
    if (view.canBet && !isDisabled) {
      setDraft({ kind, choice });
      playRouletteChip();
    }
  };

  const sendMove = async (move: RouletteMove): Promise<AckResponse> => {
    const response = await onMove(move);
    if (response.ok) setDraft(null);
    return response;
  };

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto bg-table px-2 pb-14 pt-2 sm:px-5 sm:pb-4">
      <div data-felt-table="true" className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-3 rounded-[28px] border-[4px] border-borderWarm bg-felt p-3 shadow-[inset_0_2px_16px_rgba(58,44,32,0.08)] dark:shadow-[inset_0_2px_20px_rgba(0,0,0,0.32)] sm:gap-4 sm:rounded-[40px] sm:border-[5px] sm:p-5">
        <header className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#172018] px-4 py-2.5 text-white dark:border dark:border-borderWarm/60">
          <p className="text-[11px] font-bold uppercase tracking-wider">Європейська рулетка · гра на умовні фішки</p>
          <span className="rounded-full bg-white/10 px-3 py-1 text-sm font-bold">Раунд {view.round} / {view.totalRounds}</span>
        </header>
        <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_230px]">
          <main className="flex min-w-0 flex-col gap-3 rounded-2xl border border-borderWarm bg-[#1C5536] p-3 shadow-inner dark:border-[#3D5E46] sm:gap-4 sm:p-4">
            <div className="rounded-xl bg-[#17452F] px-3 py-2 text-center text-white">
              <div className="mb-2 flex justify-between gap-2 text-xs font-bold text-white/75 sm:hidden">
                <span>Баланс: {displayedChips.toLocaleString('uk-UA')}</span>
                <span>{isSpinning ? 'Кулька крутиться…' : view.canBet ? 'Ваш хід' : activeName ? `Ставить ${activeName}` : 'Раунд завершено'}</span>
              </div>
              <div className="relative flex items-center justify-center">
                <span className="absolute left-1 hidden text-left text-xs font-bold text-white/75 sm:block">Баланс<br />{displayedChips.toLocaleString('uk-UA')}</span>
                <RouletteWheel degrees={wheelDegrees} stickerDegrees={stickerDegrees} stickerSpinning={stickerSpinning} />
                <span className="absolute right-1 hidden max-w-28 text-right text-xs font-bold text-white/75 sm:block">{isSpinning ? 'Кулька крутиться…' : view.canBet ? 'Ваш хід' : activeName ? `Ставить ${activeName}` : 'Раунд завершено'}</span>
              </div>
            </div>
            <div aria-live="polite" className="min-h-12 rounded-xl bg-[#17452F] px-3 py-2 text-center text-sm font-bold text-white">
              {isSpinning ? <p className="pt-1">Кулька крутиться… Результат буде за мить.</p> : displayedSpin ? <p>Раунд {displayedSpin.round}: {displayedSpin.number} · {displayedSpin.color === 'green' ? 'зелений' : displayedSpin.color === 'red' ? 'червоний' : 'чорний'} · {displayedSpin.number === 0 ? 'без парності' : displayedSpin.number % 2 === 0 ? 'парне' : 'непарне'}{ownSettledBet ? ` · ${ownSettledBet.won ? 'виграли' : 'втратили'} ${ownSettledBet.won ? ownSettledBet.payout - ownSettledBet.stake : ownSettledBet.stake} фішок` : ' · ви пропустили раунд'}</p> : <p className="pt-1">Зробіть ставку або пропустіть хід</p>}
            </div>
            <RouletteBettingLayout draft={draft} disabled={!view.canBet || isDisabled} onSelect={selectBet} />
            {roomState.isPaused && <p className="rounded-lg border border-borderWarm bg-surface px-3 py-2 text-center text-sm font-semibold text-textMuted">Гру поставлено на паузу</p>}
            <StakeAction canBet={view.canBet} chips={displayedChips} disabled={isDisabled} draft={draft} lastBet={lastSpin?.bets.find((bet) => bet.playerId === roomState.me.id) ?? null} onMove={sendMove} />
          </main>
          <PlayerAndHistory view={view} isSpinning={isSpinning} />
        </div>
      </div>
    </div>
  );
}
