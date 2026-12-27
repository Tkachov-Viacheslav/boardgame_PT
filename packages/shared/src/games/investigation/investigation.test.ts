import { afterEach, describe, expect, it } from 'vitest';
import type { PlayerInfo } from '../../types';
import {
  DEFAULT_INVESTIGATION_CARDS,
  INVESTIGATION_META,
  InvestigationConfigSchema,
  applyInvestigationMove,
  applyInvestigationTimeoutOrSkip,
  createInitialInvestigationState,
  formatInvestigationDeckText,
  getInvestigationTimerDurationMs,
  getInvestigationView,
  handleInvestigationPlayerRemoved,
  investigationPlugin,
  parseInvestigationDeckJson,
  parseInvestigationDeckText,
  parseInvestigationImport,
  resolveInvestigationDeckForConfig,
  setInvestigationDeckProvider,
  shouldPreserveInvestigationTimer,
  validateInvestigationMove,
} from './index';

const PLAYERS: PlayerInfo[] = [
  { id: 'p1', nickname: 'Аліса', avatarSeed: 'a' },
  { id: 'p2', nickname: 'Богдан', avatarSeed: 'b' },
  { id: 'p3', nickname: 'Віра', avatarSeed: 'c' },
];

const SAMPLE_DECK = [
  ...DEFAULT_INVESTIGATION_CARDS,
  {
    id: 'card-2',
    title: 'Ліфт на 10-й поверх',
    question: 'Чоловік щоранку їде з 10-го поверху на 1-й, а ввечері піднімається лише до 7-го і йде пішки.',
    answer: 'Він невисокого зросту і дістає лише до кнопки 7-го поверху.',
  },
];

afterEach(() => {
  setInvestigationDeckProvider(null);
});

describe('investigation plugin', () => {
  it('supports 2 to 15 players and hides answer from detectives until revealed', () => {
    expect(INVESTIGATION_META.minPlayers).toBe(2);
    expect(INVESTIGATION_META.maxPlayers).toBe(15);

    const cfg = InvestigationConfigSchema.parse({});
    expect(cfg.targetScore).toBe(30);
    expect(cfg.caseTimerSec).toBe(0);

    const state = createInitialInvestigationState(PLAYERS, cfg, () => 0);
    const leaderView = getInvestigationView(state, 'p1', 'player');
    const detectiveView = getInvestigationView(state, 'p2', 'player');
    const spectatorView = getInvestigationView(state, 'spec', 'spectator');

    expect(leaderView.isMeLeader).toBe(true);
    expect(leaderView.card.answer).toBe(DEFAULT_INVESTIGATION_CARDS[0]!.answer);
    expect(detectiveView.card.answer).toBeNull();
    expect(spectatorView.card.answer).toBeNull();
  });

  it('awards +0.5 for Yes verdict and recalculates when verdict changes', () => {
    const cfg = InvestigationConfigSchema.parse({});
    let state = createInitialInvestigationState(PLAYERS, cfg, () => 0);

    expect(validateInvestigationMove(state, 'p1', { type: 'ask_question', text: 'Чи є міст?' }).valid).toBe(false);
    expect(validateInvestigationMove(state, 'p2', { type: 'ask_question', text: 'Він жонглює?' }).valid).toBe(true);

    state = applyInvestigationMove(state, 'p2', { type: 'ask_question', text: 'Він жонглює?' });
    const qId = state.questions[0]!.id;

    state = applyInvestigationMove(state, 'p1', { type: 'answer_question', questionId: qId, verdict: 'yes' });
    expect(state.players.p2!.score).toBe(0.5);
    expect(state.players.p2!.yesCount).toBe(1);

    // Changing from 'yes' to 'no' reverts the 0.5 point
    state = applyInvestigationMove(state, 'p1', { type: 'answer_question', questionId: qId, verdict: 'no' });
    expect(state.players.p2!.score).toBe(0);
    expect(state.players.p2!.yesCount).toBe(0);

    // Oral hybrid clue award
    state = applyInvestigationMove(state, 'p1', { type: 'award_clue', playerId: 'p3', delta: 0.5 });
    expect(state.players.p3!.score).toBe(0.5);
  });

  it('awards +1 to solver, reveals answer to all, and makes solver the next leader', () => {
    setInvestigationDeckProvider(() => SAMPLE_DECK);
    const cfg = InvestigationConfigSchema.parse({ targetScore: 30 });
    let state = createInitialInvestigationState(PLAYERS, cfg, () => 0);

    state = applyInvestigationMove(state, 'p1', { type: 'mark_solved', solverId: 'p3' });
    expect(state.phase).toBe('revealed');
    expect(state.revealReason).toBe('solved');
    expect(state.players.p3!.score).toBe(1);
    expect(state.nextLeaderId).toBe('p3');

    const detectiveView = getInvestigationView(state, 'p2', 'player');
    expect(detectiveView.card.answer).toBeTruthy();

    state = applyInvestigationMove(state, 'p3', { type: 'next_case' });
    expect(state.phase).toBe('investigating');
    expect(state.leaderId).toBe('p3');
    expect(state.caseNumber).toBe(2);
  });

  it('rotates leader clockwise on give_up or timeout and reveals answer', () => {
    setInvestigationDeckProvider(() => SAMPLE_DECK);
    const cfg = InvestigationConfigSchema.parse({ caseTimerSec: 300 });
    let state = createInitialInvestigationState(PLAYERS, cfg, () => 0);

    expect(getInvestigationTimerDurationMs(cfg, state, 60)).toBe(300_000);

    const afterQ = applyInvestigationMove(state, 'p2', { type: 'ask_question', text: 'Яблука цілі?' });
    expect(shouldPreserveInvestigationTimer(state, afterQ)).toBe(true);

    const timeoutOutcome = applyInvestigationTimeoutOrSkip(afterQ, 'p1');
    state = timeoutOutcome.nextState;
    expect(state.phase).toBe('revealed');
    expect(state.revealReason).toBe('timeout');
    expect(state.nextLeaderId).toBe('p2');
    expect(getInvestigationTimerDurationMs(cfg, state, 60)).toBe(0);

    state = applyInvestigationMove(state, 'p1', { type: 'next_case' });
    expect(state.leaderId).toBe('p2');
  });

  it('finishes match when target score is reached on mark_solved', () => {
    const cfg = InvestigationConfigSchema.parse({ targetScore: 10 });
    let state = createInitialInvestigationState(PLAYERS, cfg, () => 0);
    state.players.p2!.score = 9.5;

    state = applyInvestigationMove(state, 'p1', { type: 'mark_solved', solverId: 'p2' });
    expect(state.players.p2!.score).toBe(10.5);
    expect(state.result).not.toBeNull();
    expect(state.result?.status).toBe('win');
    expect(state.result?.winnerId).toBe('p2');
  });

  it('handles leader leaving cleanly and parses JSON deck', () => {
    const cfg = InvestigationConfigSchema.parse({});
    const state = createInitialInvestigationState(PLAYERS, cfg, () => 0);
    const removed = handleInvestigationPlayerRemoved(state, 'p1');
    expect(removed.nextState.leaderId).toBe('p2');
    expect(removed.nextState.result).toBeNull();

    const parsed = parseInvestigationDeckJson(
      JSON.stringify([
        { title: 'Справа А', question: 'Питання А', answer: 'Відповідь А' },
        { title: '', question: 'Невалідна', answer: 'Ні' },
      ]),
    );
    expect(parsed).toHaveLength(1);
    expect(parsed[0]!.id).toBe('card-1');
  });

  it('parses multi-paragraph .txt decks, sanitizes config for clients, and clears custom cards after match', () => {
    const rawTxt = [
      '# Інструкція: рядки з # ігноруються',
      'Назва: Падіння з гори',
      'Питання: Перший абзац історії.',
      '',
      'Другий абзац із питанням?',
      'Відповідь: Він купив квиток в один бік.',
      '---',
      'Назва: Справа 2',
      'Умова: Коротке питання',
      'Розгадка: Коротка відповідь',
    ].join('\n');

    const parsedTxt = parseInvestigationDeckText(rawTxt);
    expect(parsedTxt).toHaveLength(2);
    expect(parsedTxt[0]!.question).toBe('Перший абзац історії.\n\nДругий абзац із питанням?');
    expect(parseInvestigationImport(formatInvestigationDeckText(parsedTxt))).toEqual(parsedTxt);

    const customCfg = InvestigationConfigSchema.parse({
      deckMode: 'custom',
      customCards: parsedTxt,
    });
    expect(resolveInvestigationDeckForConfig(customCfg)).toHaveLength(2);

    const sanitized = investigationPlugin.sanitizeConfigForClient!(customCfg) as Record<
      string,
      unknown
    >;
    expect(sanitized.customCardsCount).toBe(2);
    expect(sanitized.customCards).toBeUndefined();

    const customState = createInitialInvestigationState(PLAYERS, customCfg, () => 0);
    const customView = getInvestigationView(customState, 'p2', 'player');
    expect(customView.config.customCardsCount).toBe(2);
    expect(customView.config.customCards).toBeUndefined();

    const afterMatch = investigationPlugin.onMatchEndedConfig!(customCfg);
    expect(afterMatch.customCards).toBeUndefined();
    expect(afterMatch.deckMode).toBe('default');
  });

  it('covers timer target, timeout in revealed/finished phases, give_up, and last-player removal', () => {
    setInvestigationDeckProvider(() => SAMPLE_DECK);
    const cfg = InvestigationConfigSchema.parse({ targetScore: 30 });
    let state = createInitialInvestigationState(PLAYERS, cfg, () => 0);

    expect(investigationPlugin.getTimerTargetPlayerId(state)).toBe('p1');

    // give_up reveals answer and rotates leader
    state = applyInvestigationMove(state, 'p1', { type: 'give_up' });
    expect(state.phase).toBe('revealed');
    expect(state.revealReason).toBe('gave_up');
    expect(investigationPlugin.getTimerTargetPlayerId(state)).toBe(state.nextLeaderId);

    // Timeout in revealed phase advances to next case
    const nextCaseOutcome = applyInvestigationTimeoutOrSkip(state, state.nextLeaderId!);
    state = nextCaseOutcome.nextState;
    expect(state.phase).toBe('investigating');
    expect(state.caseNumber).toBe(2);

    // Removing players until 1 remains ends the match
    const afterFirstLeave = handleInvestigationPlayerRemoved(state, 'p3').nextState;
    expect(afterFirstLeave.result).toBeNull();
    const afterSecondLeave = handleInvestigationPlayerRemoved(afterFirstLeave, 'p2').nextState;
    expect(afterSecondLeave.result).not.toBeNull();
    expect(investigationPlugin.getTimerTargetPlayerId(afterSecondLeave)).toBeNull();
    expect(applyInvestigationTimeoutOrSkip(afterSecondLeave, 'p1').nextState).toBe(afterSecondLeave);
  });
});
