'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, Loader2, MapPin, Plus, RefreshCw, Search, Sparkles, Trash2 } from 'lucide-react';
import {
  approveAdminCity,
  dismissAdminMissingCity,
  fetchAdminMissingCities,
  lookupAdminCity,
  type AdminMissingCityItem,
} from '@/lib/adminClient';

function formatTitleCase(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return trimmed
    .split(/(\s+|-)/)
    .map((part) => (part.length > 0 && /[а-яіїєґa-z]/i.test(part[0] ?? '')
      ? `${part[0]!.toUpperCase()}${part.slice(1)}`
      : part))
    .join('');
}

function formatDateUk(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function MissingCityRow({
  item,
  busy,
  onApprove,
  onDismiss,
}: {
  item: AdminMissingCityItem;
  busy: boolean;
  onApprove: (payload: {
    nameUk: string;
    countryCode: string;
    population: number;
    aliases?: string[];
  }) => Promise<void>;
  onDismiss: (normalized: string) => Promise<void>;
}) {
  const initialName = formatTitleCase(item.rawExamples[0] ?? item.normalized);
  const [nameUk, setNameUk] = useState(initialName);
  const [countryCode, setCountryCode] = useState('UA');
  const [population, setPopulation] = useState('5000');
  const [aliases, setAliases] = useState<string[]>([]);
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupHint, setLookupHint] = useState<{ ok: boolean; text: string } | null>(null);

  const handleLookup = async (): Promise<void> => {
    const query = nameUk.trim() || initialName;
    if (query.length < 2) return;
    setLookingUp(true);
    setLookupHint(null);
    try {
      const res = await lookupAdminCity(query);
      if (!res.result) {
        setLookupHint({ ok: false, text: 'Не знайдено у Wikidata' });
        return;
      }
      setNameUk(res.result.nameUk);
      setCountryCode(res.result.countryCode);
      setPopulation(String(res.result.population));
      setAliases(res.result.aliases);
      const desc = res.result.descriptionUk ? ` — ${res.result.descriptionUk}` : '';
      const aliasText =
        res.result.aliases.length > 0 ? ` · аліаси: ${res.result.aliases.join(', ')}` : '';
      setLookupHint({
        ok: true,
        text: `Wikidata (${res.result.wikidataId})${desc}${aliasText}`,
      });
    } catch {
      setLookupHint({ ok: false, text: 'Помилка запиту до Wikidata' });
    } finally {
      setLookingUp(false);
    }
  };

  const handleApprove = (): void => {
    const pop = Number.parseInt(population, 10);
    void onApprove({
      nameUk: nameUk.trim() || initialName,
      countryCode: countryCode.trim().toUpperCase().slice(0, 2) || 'UA',
      population: Number.isFinite(pop) && pop >= 0 ? pop : 5000,
      ...(aliases.length > 0 ? { aliases } : {}),
    });
  };

  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-borderWarm bg-canvas/70 p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={nameUk}
            onChange={(e) => setNameUk(e.target.value)}
            aria-label="Назва міста"
            className="w-48 rounded-lg border border-borderWarm bg-surface px-2.5 py-1 text-sm font-semibold text-textPrimary focus:border-terracotta focus:outline-none"
          />
          <input
            type="text"
            value={countryCode}
            maxLength={2}
            onChange={(e) => setCountryCode(e.target.value.toUpperCase())}
            title="Код країни (ISO-2, наприклад UA, PL, FR)"
            aria-label="Код країни"
            className="w-14 rounded-lg border border-borderWarm bg-surface px-2 py-1 text-center text-xs font-bold uppercase text-textPrimary focus:border-terracotta focus:outline-none"
          />
          <input
            type="number"
            min={0}
            max={50000000}
            value={population}
            onChange={(e) => setPopulation(e.target.value)}
            title="Населення (25000+ для режиму «Лише великі міста»)"
            aria-label="Населення"
            className="w-24 rounded-lg border border-borderWarm bg-surface px-2 py-1 text-xs text-textPrimary focus:border-terracotta focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-textMuted">
          <span className="font-semibold text-terracotta">Запитів: {item.count}</span>
          <span>Режим: {item.lastScope === 'ukraine' ? 'Тільки Україна' : 'Увесь світ'}</span>
          {item.lastRequiredLetter && <span>Літера: «{item.lastRequiredLetter}»</span>}
          <span>Останній раз: {formatDateUk(item.lastSeenAt)}</span>
          {item.rawExamples.length > 1 && (
            <span>Варіанти: {item.rawExamples.join(', ')}</span>
          )}
        </div>

        {lookupHint && (
          <p className={`text-[11px] font-medium ${lookupHint.ok ? 'text-olive' : 'text-terracotta'}`}>
            {lookupHint.text}
          </p>
        )}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy || lookingUp || nameUk.trim().length < 2}
          onClick={() => void handleLookup()}
          title="Підтягнути назву, країну, населення та аліаси з Wikidata"
          className="inline-flex items-center gap-1 rounded-xl border border-borderWarm bg-surface px-2.5 py-1.5 text-xs font-semibold text-textPrimary transition hover:border-terracotta/50 hover:text-terracotta disabled:opacity-50"
        >
          {lookingUp ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5 text-terracotta" />
          )}
          Знайти
        </button>
        <button
          type="button"
          disabled={busy || nameUk.trim().length < 2}
          onClick={handleApprove}
          className="inline-flex items-center gap-1 rounded-xl bg-olive px-3 py-1.5 text-xs font-semibold text-onAccent transition hover:brightness-105 disabled:opacity-50"
        >
          <Check className="h-3.5 w-3.5" />
          Схвалити
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void onDismiss(item.normalized)}
          title="Відхилити і прибрати зі списку"
          className="inline-flex items-center gap-1 rounded-xl border border-borderWarm bg-surface px-2.5 py-1.5 text-xs font-semibold text-textMuted transition hover:border-terracotta/50 hover:text-terracotta disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Відхилити
        </button>
      </div>
    </div>
  );
}

export function AdminCitiesPanel() {
  const [items, setItems] = useState<AdminMissingCityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [noticeUk, setNoticeUk] = useState<string | null>(null);
  const [errorUk, setErrorUk] = useState<string | null>(null);

  const [manualName, setManualName] = useState('');
  const [manualCountry, setManualCountry] = useState('UA');
  const [manualPop, setManualPop] = useState('5000');
  const [manualAliases, setManualAliases] = useState('');
  const [manualLookingUp, setManualLookingUp] = useState(false);
  const [manualHint, setManualHint] = useState<{ ok: boolean; text: string } | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminMissingCities();
      setItems(res.items);
      setErrorUk(null);
    } catch (err: unknown) {
      setErrorUk(err instanceof Error ? err.message : 'Не вдалося завантажити список міст');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const handleApprove = async (
    key: string,
    payload: { nameUk: string; countryCode: string; population: number; aliases?: string[] },
  ): Promise<void> => {
    setBusyKey(key);
    setNoticeUk(null);
    setErrorUk(null);
    try {
      const res = await approveAdminCity(payload);
      setNoticeUk(
        `Додано «${res.city.nameUk}» (${res.city.countryCode}) — збережено в Supabase і вже активно у грі`,
      );
      await loadItems();
    } catch (err: unknown) {
      setErrorUk(err instanceof Error ? err.message : 'Не вдалося додати місто');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDismiss = async (normalized: string): Promise<void> => {
    setBusyKey(normalized);
    setNoticeUk(null);
    setErrorUk(null);
    try {
      await dismissAdminMissingCity(normalized);
      setItems((prev) => prev.filter((item) => item.normalized !== normalized));
    } catch (err: unknown) {
      setErrorUk(err instanceof Error ? err.message : 'Не вдалося видалити запис');
    } finally {
      setBusyKey(null);
    }
  };

  const handleManualLookup = async (): Promise<void> => {
    const query = manualName.trim();
    if (query.length < 2) return;
    setManualLookingUp(true);
    setManualHint(null);
    try {
      const res = await lookupAdminCity(query);
      if (!res.result) {
        setManualHint({ ok: false, text: 'Не знайдено у Wikidata' });
        return;
      }
      setManualName(res.result.nameUk);
      setManualCountry(res.result.countryCode);
      setManualPop(String(res.result.population));
      setManualAliases(res.result.aliases.join(', '));
      const desc = res.result.descriptionUk ? ` — ${res.result.descriptionUk}` : '';
      setManualHint({ ok: true, text: `Wikidata (${res.result.wikidataId})${desc}` });
    } catch {
      setManualHint({ ok: false, text: 'Помилка запиту до Wikidata' });
    } finally {
      setManualLookingUp(false);
    }
  };

  const handleManualSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    const clean = manualName.trim();
    if (clean.length < 2) return;
    const pop = Number.parseInt(manualPop, 10);
    const aliases = manualAliases
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await handleApprove('manual', {
      nameUk: clean,
      countryCode: manualCountry.trim().toUpperCase().slice(0, 2) || 'UA',
      population: Number.isFinite(pop) && pop >= 0 ? pop : 5000,
      ...(aliases.length > 0 ? { aliases } : {}),
    });
    setManualName('');
    setManualAliases('');
  };

  const query = search.trim().toLowerCase();
  const filtered = query
    ? items.filter(
        (item) =>
          item.normalized.includes(query) ||
          item.rawExamples.some((ex) => ex.toLowerCase().includes(query)),
      )
    : items;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-borderWarm bg-surface p-4 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <Plus className="h-4 w-4 text-olive" />
          <h2 className="font-serif text-base font-bold text-textPrimary">
            Додати місто вручну
          </h2>
        </div>

        <form onSubmit={(e) => void handleManualSubmit(e)} className="grid gap-2 sm:grid-cols-[1fr_80px_110px_1fr_auto_auto]">
          <input
            type="text"
            value={manualName}
            onChange={(e) => setManualName(e.target.value)}
            placeholder="Назва міста українською"
            className="rounded-xl border border-borderWarm bg-canvas px-3 py-2 text-sm text-textPrimary placeholder:text-textMuted focus:border-terracotta focus:outline-none"
          />
          <input
            type="text"
            maxLength={2}
            value={manualCountry}
            onChange={(e) => setManualCountry(e.target.value.toUpperCase())}
            placeholder="UA"
            title="Код країни (ISO-2)"
            className="rounded-xl border border-borderWarm bg-canvas px-2.5 py-2 text-center text-sm font-semibold uppercase text-textPrimary focus:border-terracotta focus:outline-none"
          />
          <input
            type="number"
            min={0}
            max={50000000}
            value={manualPop}
            onChange={(e) => setManualPop(e.target.value)}
            placeholder="Населення"
            title="Населення (25000+ для режиму «Лише великі міста»)"
            className="rounded-xl border border-borderWarm bg-canvas px-2.5 py-2 text-sm text-textPrimary focus:border-terracotta focus:outline-none"
          />
          <input
            type="text"
            value={manualAliases}
            onChange={(e) => setManualAliases(e.target.value)}
            placeholder="Аліаси через кому (опційно)"
            className="rounded-xl border border-borderWarm bg-canvas px-3 py-2 text-sm text-textPrimary placeholder:text-textMuted focus:border-terracotta focus:outline-none"
          />
          <button
            type="button"
            disabled={manualLookingUp || manualName.trim().length < 2}
            onClick={() => void handleManualLookup()}
            title="Підтягнути дані з Wikidata"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-borderWarm bg-canvas px-3 py-2 text-sm font-semibold text-textPrimary transition hover:border-terracotta/50 hover:text-terracotta disabled:opacity-50"
          >
            {manualLookingUp ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4 text-terracotta" />
            )}
            Знайти
          </button>
          <button
            type="submit"
            disabled={busyKey === 'manual' || manualName.trim().length < 2}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-terracotta px-4 py-2 text-sm font-semibold text-onAccent transition hover:bg-terracottaHover disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Додати
          </button>
        </form>
        {manualHint && (
          <p className={`mt-2 text-xs font-medium ${manualHint.ok ? 'text-olive' : 'text-terracotta'}`}>
            {manualHint.text}
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-borderWarm bg-surface p-4 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-terracotta" />
            <h2 className="font-serif text-base font-bold text-textPrimary">
              Невідомі слова від гравців ({items.length})
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-textMuted" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Пошук слова…"
                className="w-44 rounded-xl border border-borderWarm bg-canvas py-1.5 pl-8 pr-2.5 text-xs text-textPrimary placeholder:text-textMuted focus:border-terracotta focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadItems()}
              className="inline-flex items-center gap-1 rounded-xl border border-borderWarm bg-canvas px-3 py-1.5 text-xs font-semibold text-textPrimary transition hover:bg-table disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Оновити
            </button>
          </div>
        </div>

        <p className="mb-3 text-xs text-textMuted">
          Ухвалені слова та черга невідомих слів зберігаються в Supabase (таблиця{' '}
          <code className="rounded bg-canvas px-1 py-0.5">app_runtime_settings</code>, ключі{' '}
          <code className="rounded bg-canvas px-1 py-0.5">cities_custom</code> /{' '}
          <code className="rounded bg-canvas px-1 py-0.5">cities_missing</code>), тому вони
          зберігаються після редеплою на Render і стають доступними у грі миттєво.
        </p>

        {noticeUk && (
          <div className="mb-3 rounded-xl border border-olive/40 bg-olive/10 px-3 py-2 text-xs font-medium text-olive">
            {noticeUk}
          </div>
        )}
        {errorUk && (
          <div className="mb-3 rounded-xl border border-terracotta/40 bg-terracotta/10 px-3 py-2 text-xs font-medium text-terracotta">
            {errorUk}
          </div>
        )}

        {loading ? (
          <p className="py-8 text-center text-sm text-textMuted">Завантаження списку…</p>
        ) : filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-textMuted">
            {items.length === 0
              ? 'Немає невідомих слів на перевірку.'
              : 'Нічого не знайдено за вашим фільтром.'}
          </p>
        ) : (
          <div className="space-y-2">
            {filtered.map((item) => (
              <MissingCityRow
                key={item.normalized}
                item={item}
                busy={busyKey === item.normalized}
                onApprove={(payload) => handleApprove(item.normalized, payload)}
                onDismiss={handleDismiss}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
