'use client';

import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Download, FileText, Plus, Trash2, Upload, X } from 'lucide-react';
import {
  INVESTIGATION_MAX_CUSTOM_CARDS,
  formatInvestigationDeckText,
  parseInvestigationImport,
  type InvestigationCustomCardInput,
  type InvestigationDeckMode,
} from '@boardgame/shared';
import { cn } from '@/lib/cn';

export interface InvestigationCustomDeckModalProps {
  open: boolean;
  initialMode: InvestigationDeckMode;
  onClose: () => void;
  onApply: (payload: {
    deckMode: InvestigationDeckMode;
    customCards: InvestigationCustomCardInput[];
  }) => void;
}

const SAMPLE_TEMPLATE_TXT = [
  '# ==========================================================',
  '# ІНСТРУКЦІЯ: ЯК ОФОРМИТИ ВЛАСНІ КАРТКИ',
  '# ==========================================================',
  '# 1. Кожна картка має 3 обовʼязкові поля: Назва, Питання, Відповідь.',
  '# 2. Між картками ставте роздільник --- (три дефіси з нового рядка).',
  '# 3. Абзаци в питанні чи відповіді робіть звичайним Enter',
  '#    (порожній рядок автоматично стане новим абзацом на картці).',
  '# 4. Рядки, що починаються з #, ігноруються — інструкцію можна не видаляти.',
  '# 5. Ліміт — до 60 карток на 1 партію (ніде не зберігаються після гри).',
  '# ==========================================================',
  '',
  'Назва: Падіння з гори',
  'Питання: Містер і місіс Клайд на літаку вирушили у подорож у гори. Через два дні містер Клайд повернувся один.',
  '',
  'Наступного дня детектив заарештував його після дзвінка турагенту. Що розповів турагент?',
  'Відповідь: Містер Клайд купив два квитки туди, а назад — лише один.',
  '---',
  'Назва: Записка в книзі',
  'Питання: Підозрюваний стверджував, що поклав лист між 15-ю і 16-ю сторінками роману. Чому детектив одразу зрозумів, що він бреше?',
  'Відповідь: 15-та і 16-та сторінки — це дві сторони одного аркуша.',
].join('\n');

function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function InvestigationCustomDeckModal({
  open,
  initialMode,
  onClose,
  onApply,
}: InvestigationCustomDeckModalProps): React.JSX.Element | null {
  const [tab, setTab] = useState<'manual' | 'import'>('manual');
  const [deckMode, setDeckMode] = useState<InvestigationDeckMode>(
    initialMode === 'mixed' ? 'mixed' : 'custom',
  );
  const [cards, setCards] = useState<InvestigationCustomCardInput[]>([]);
  const [title, setTitle] = useState<string>('');
  const [question, setQuestion] = useState<string>('');
  const [answer, setAnswer] = useState<string>('');
  const [importText, setImportText] = useState<string>('');
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTab('manual');
    setDeckMode(initialMode === 'mixed' ? 'mixed' : 'custom');
    setCards([]);
    setTitle('');
    setQuestion('');
    setAnswer('');
    setImportText('');
    setNotice(null);
  }, [open, initialMode]);

  if (!open) return null;

  const appendCards = (incoming: InvestigationCustomCardInput[]): void => {
    if (incoming.length === 0) {
      setNotice('Не знайдено жодної повної картки (потрібні Назва, Питання та Відповідь).');
      return;
    }
    const roomLeft = Math.max(0, INVESTIGATION_MAX_CUSTOM_CARDS - cards.length);
    if (roomLeft === 0) {
      setNotice(`Досягнуто ліміт у ${INVESTIGATION_MAX_CUSTOM_CARDS} карток на 1 партію.`);
      return;
    }
    const added = incoming.slice(0, roomLeft);
    setCards((prev) => [...prev, ...added]);
    setNotice(
      added.length < incoming.length
        ? `Додано ${added.length} карток (ліміт ${INVESTIGATION_MAX_CUSTOM_CARDS}).`
        : `Додано карток: ${added.length}.`,
    );
  };

  const handleAddManual = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    const t = title.trim();
    const q = question.trim();
    const a = answer.trim();
    if (!t || !q || !a) {
      setNotice('Заповніть назву, умову та розгадку.');
      return;
    }
    appendCards([{ title: t, question: q, answer: a }]);
    setTitle('');
    setQuestion('');
    setAnswer('');
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>): void => {
    const file = e.currentTarget.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      appendCards(parseInvestigationImport(content));
    };
    reader.readAsText(file, 'utf-8');
    e.currentTarget.value = '';
  };

  const handleParseTextarea = (): void => {
    const parsed = parseInvestigationImport(importText);
    appendCards(parsed);
    if (parsed.length > 0) setImportText('');
  };

  const handleSave = (): void => {
    if (cards.length === 0) {
      setNotice('Додайте хоча б одну картку.');
      return;
    }
    onApply({ deckMode, customCards: cards });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Свої картки на 1 гру"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1E14]/50 p-3 backdrop-blur-[2px] dark:bg-black/70 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-borderWarm bg-surface shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-borderWarm px-5 py-4">
          <div>
            <h2 className="font-serif text-lg font-semibold text-textPrimary sm:text-xl">
              Свої картки (на 1 партію)
            </h2>
            <p className="mt-0.5 text-xs text-textMuted">
              Зберігаються лише в памʼяті на цю гру — без БД і без спойлерів для детективів.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="rounded-xl p-1.5 text-textMuted transition hover:bg-table hover:text-textPrimary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { setTab('manual'); setNotice(null); }}
              className={cn(
                'flex-1 rounded-xl border px-3 py-2 text-xs font-semibold transition',
                tab === 'manual'
                  ? 'border-terracotta bg-terracotta text-onAccent'
                  : 'border-borderWarm bg-canvas text-textPrimary hover:bg-table/70',
              )}
            >
              Додати вручну
            </button>
            <button
              type="button"
              onClick={() => { setTab('import'); setNotice(null); }}
              className={cn(
                'flex-1 rounded-xl border px-3 py-2 text-xs font-semibold transition',
                tab === 'import'
                  ? 'border-terracotta bg-terracotta text-onAccent'
                  : 'border-borderWarm bg-canvas text-textPrimary hover:bg-table/70',
              )}
            >
              Імпорт із .txt / .json
            </button>
          </div>

          {tab === 'manual' ? (
            <form onSubmit={handleAddManual} className="space-y-2.5">
              <input
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.currentTarget.value)}
                placeholder="Назва справи (наприклад, Загадка годинника)"
                className="w-full rounded-xl border border-borderWarm bg-canvas px-3 py-2 text-sm text-textPrimary placeholder:text-textMuted focus:border-terracotta focus:outline-hidden"
              />
              <textarea
                rows={3}
                maxLength={2000}
                value={question}
                onChange={(e) => setQuestion(e.currentTarget.value)}
                placeholder="Умова справи (Enter додає новий рядок або абзац)…"
                className="w-full resize-y rounded-xl border border-borderWarm bg-canvas px-3 py-2 text-sm text-textPrimary placeholder:text-textMuted focus:border-terracotta focus:outline-hidden"
              />
              <textarea
                rows={2}
                maxLength={2000}
                value={answer}
                onChange={(e) => setAnswer(e.currentTarget.value)}
                placeholder="Розгадка (бачить лише ведучий до відкриття)…"
                className="w-full resize-y rounded-xl border border-borderWarm bg-canvas px-3 py-2 text-sm text-textPrimary placeholder:text-textMuted focus:border-terracotta focus:outline-hidden"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-olive px-4 py-2 text-xs font-semibold text-onAccent transition hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" />
                Додати картку
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-olive bg-olive/10 px-3.5 py-2 text-xs font-semibold text-olive transition hover:bg-olive hover:text-onAccent">
                  <Upload className="h-3.5 w-3.5" />
                  Обрати файл (.txt / .json)
                  <input
                    type="file"
                    accept=".txt,.json,text/plain,application/json"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => downloadTextFile('shablon-kartok.txt', SAMPLE_TEMPLATE_TXT)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-borderWarm bg-canvas px-3 py-2 text-xs font-semibold text-textPrimary transition hover:bg-table"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Скачати шаблон .txt
                </button>
              </div>

              <textarea
                rows={5}
                value={importText}
                onChange={(e) => setImportText(e.currentTarget.value)}
                placeholder={'Або вставте текст сюди:\nНазва: ...\nПитання: ...\nВідповідь: ...\n---'}
                className="w-full resize-y rounded-xl border border-borderWarm bg-canvas px-3 py-2 font-mono text-xs text-textPrimary placeholder:text-textMuted focus:border-terracotta focus:outline-hidden"
              />
              <button
                type="button"
                onClick={handleParseTextarea}
                disabled={importText.trim().length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-olive px-4 py-2 text-xs font-semibold text-onAccent transition hover:opacity-90 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Розпізнати й додати
              </button>
            </div>
          )}

          {notice && (
            <p className="rounded-xl border border-borderWarm bg-canvas px-3 py-2 text-xs font-medium text-textPrimary">
              {notice}
            </p>
          )}

          <div className="space-y-2 border-t border-borderWarm pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-textMuted">
                Додані картки ({cards.length} / {INVESTIGATION_MAX_CUSTOM_CARDS})
              </span>
              {cards.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile('moi-kartky.txt', formatInvestigationDeckText(cards))
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-olive hover:underline"
                >
                  <Download className="h-3.5 w-3.5" />
                  Зберегти собі (.txt)
                </button>
              )}
            </div>

            {cards.length === 0 ? (
              <p className="rounded-xl border border-dashed border-borderWarm bg-canvas/60 px-3 py-4 text-center text-xs text-textMuted">
                Поки порожньо — додайте картки вручну або завантажте файл.
              </p>
            ) : (
              <ul className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                {cards.map((card, idx) => (
                  <li
                    key={`${card.title}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-borderWarm bg-canvas px-3 py-1.5 text-xs"
                  >
                    <span className="truncate font-semibold text-textPrimary">
                      {idx + 1}. {card.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCards((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Видалити ${card.title}`}
                      className="rounded-lg p-1 text-textMuted transition hover:bg-table hover:text-terracotta"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-borderWarm bg-canvas/60 px-5 py-3.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDeckMode('custom')}
              className={cn(
                'rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition',
                deckMode === 'custom'
                  ? 'border-olive bg-olive text-onAccent'
                  : 'border-borderWarm bg-surface text-textPrimary',
              )}
            >
              Тільки свої
            </button>
            <button
              type="button"
              onClick={() => setDeckMode('mixed')}
              className={cn(
                'rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition',
                deckMode === 'mixed'
                  ? 'border-olive bg-olive text-onAccent'
                  : 'border-borderWarm bg-surface text-textPrimary',
              )}
            >
              Базова + свої
            </button>
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={cards.length === 0}
            className="rounded-xl bg-terracotta px-4 py-2 text-xs font-bold text-onAccent shadow-xs transition hover:bg-terracottaHover disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
          >
            Застосувати на 1 гру ({cards.length})
          </button>
        </div>
      </div>
    </div>
  );
}
