'use client';

import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  Globe,
  Laptop,
  Link2,
  RotateCcw,
  Smartphone,
  Users,
} from 'lucide-react';
import type { AdminTrafficBucket, AdminTrafficData } from '@/lib/adminClient';

const LABEL_MAP: Record<string, string> = {
  $direct: 'Прямий перехід',
  Desktop: "Комп'ютер",
  Mobile: 'Мобільний',
  Tablet: 'Планшет',
  '/': 'Головна (/)',
};

function formatBucketLabel(raw: string): string {
  return LABEL_MAP[raw] ?? raw;
}

function KpiTile({
  label,
  value,
  badge,
  icon,
}: {
  label: string;
  value: number;
  badge?: string;
  icon: React.ReactNode;
}): React.JSX.Element {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-borderWarm/70 bg-canvas/80 px-3.5 py-3">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-textMuted">{label}</p>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="font-mono text-2xl font-bold text-textPrimary">{value}</span>
          {badge && (
            <span className="rounded-md bg-olive/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-olive">
              {badge}
            </span>
          )}
        </div>
      </div>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface text-terracotta shadow-sm ring-1 ring-borderWarm/60">
        {icon}
      </div>
    </div>
  );
}

function MetricBarList({
  items,
  maxVisible = 6,
  barColorClass = 'bg-terracotta/75',
}: {
  items: AdminTrafficBucket[];
  maxVisible?: number;
  barColorClass?: string;
}): React.JSX.Element {
  const [expanded, setExpanded] = useState(false);

  if (items.length === 0) {
    return <p className="mt-3 text-xs text-textMuted">Даних за цей період ще немає.</p>;
  }

  const total = items.reduce((acc, item) => acc + item.count, 0);
  const visibleItems = expanded ? items : items.slice(0, maxVisible);
  const hiddenCount = items.length - maxVisible;

  return (
    <div className="mt-3 space-y-2.5">
      <ul className="space-y-2.5">
        {visibleItems.map((item) => {
          const sharePct = total > 0 ? Math.round((item.count / total) * 100) : 0;
          const barWidth = total > 0 ? Math.max(3, (item.count / total) * 100) : 0;
          const displayLabel = formatBucketLabel(item.label);
          return (
            <li key={item.label} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium text-textPrimary" title={item.label}>
                  {displayLabel}
                </span>
                <span className="shrink-0 font-mono text-[11px] text-textMuted">
                  <strong className="font-semibold text-textPrimary">{item.count}</strong>
                  <span className="ml-1 opacity-75">{sharePct}%</span>
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-borderWarm/40">
                <div
                  style={{ width: `${barWidth}%` }}
                  className={`h-full rounded-full transition-all ${barColorClass}`}
                />
              </div>
            </li>
          );
        })}
      </ul>

      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 text-xs font-medium text-terracotta transition hover:underline"
        >
          {expanded ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              Згорнути
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              Показати ще ({hiddenCount})
            </>
          )}
        </button>
      )}
    </div>
  );
}

function MetricCard({
  title,
  icon,
  items,
  maxVisible = 6,
  barColorClass,
}: {
  title: string;
  icon: React.ReactNode;
  items: AdminTrafficBucket[];
  maxVisible?: number;
  barColorClass?: string;
}): React.JSX.Element {
  return (
    <div className="rounded-xl border border-borderWarm/70 bg-canvas/80 p-3.5">
      <div className="flex items-center gap-1.5 text-textMuted">
        {icon}
        <h3 className="text-xs font-semibold uppercase tracking-wide">{title}</h3>
      </div>
      <MetricBarList items={items} maxVisible={maxVisible} barColorClass={barColorClass} />
    </div>
  );
}

function AcquisitionCard({
  referrers,
  utmSources,
}: {
  referrers: AdminTrafficBucket[];
  utmSources: AdminTrafficBucket[];
}): React.JSX.Element {
  const [tab, setTab] = useState<'referrers' | 'utm'>('referrers');
  const activeItems = tab === 'referrers' ? referrers : utmSources;

  return (
    <div className="rounded-xl border border-borderWarm/70 bg-canvas/80 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-textMuted">
          <Link2 className="h-3.5 w-3.5" />
          <h3 className="text-xs font-semibold uppercase tracking-wide">Джерела переходів</h3>
        </div>
        <div className="inline-flex rounded-lg border border-borderWarm/70 bg-surface p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setTab('referrers')}
            className={`rounded-md px-2 py-0.5 font-semibold transition ${
              tab === 'referrers'
                ? 'bg-terracotta text-white'
                : 'text-textMuted hover:text-textPrimary'
            }`}
          >
            Звідки ({referrers.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('utm')}
            className={`rounded-md px-2 py-0.5 font-semibold transition ${
              tab === 'utm'
                ? 'bg-terracotta text-white'
                : 'text-textMuted hover:text-textPrimary'
            }`}
          >
            UTM ({utmSources.length})
          </button>
        </div>
      </div>
      <MetricBarList items={activeItems} maxVisible={6} />
    </div>
  );
}

export function AdminTrafficSection({
  traffic,
}: {
  traffic: AdminTrafficData | null;
}): React.JSX.Element {
  const returningPct =
    traffic && traffic.uniqueVisitors > 0
      ? `${Math.round((traffic.returningVisitors / traffic.uniqueVisitors) * 100)}%`
      : undefined;

  return (
    <section className="rounded-2xl border border-borderWarm bg-surface p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-lg font-bold text-textPrimary">
          Джерела трафіку (PostHog)
        </h2>
        {traffic?.configured && !traffic.errorUk && (
          <span className="rounded-lg border border-borderWarm/70 bg-canvas px-2 py-0.5 font-mono text-[11px] text-textMuted">
            Період: {traffic.range}
          </span>
        )}
      </div>

      {!traffic ? null : !traffic.configured ? (
        <p className="mt-3 text-xs text-textMuted">
          Додайте <code className="font-mono">POSTHOG_PERSONAL_API_KEY</code> та{' '}
          <code className="font-mono">POSTHOG_PROJECT_ID</code> у{' '}
          <code className="font-mono">apps/server/.env</code> (і{' '}
          <code className="font-mono">NEXT_PUBLIC_POSTHOG_KEY</code> у вебі).
        </p>
      ) : traffic.errorUk ? (
        <p className="mt-3 text-sm text-terracotta">{traffic.errorUk}</p>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <KpiTile
              label="Переглядів"
              value={traffic.pageviews}
              icon={<Eye className="h-4 w-4" />}
            />
            <KpiTile
              label="Унікальних"
              value={traffic.uniqueVisitors}
              icon={<Users className="h-4 w-4" />}
            />
            <KpiTile
              label="Повернулися (2+ дні)"
              value={traffic.returningVisitors}
              badge={returningPct}
              icon={<RotateCcw className="h-4 w-4" />}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <AcquisitionCard referrers={traffic.referrers} utmSources={traffic.utmSources} />
            <MetricCard
              title="Популярні сторінки"
              icon={<Compass className="h-3.5 w-3.5" />}
              items={traffic.topPages}
              maxVisible={6}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              title="Країни"
              icon={<Globe className="h-3.5 w-3.5" />}
              items={traffic.countries}
              maxVisible={5}
              barColorClass="bg-olive/75"
            />
            <MetricCard
              title="Пристрої"
              icon={<Smartphone className="h-3.5 w-3.5" />}
              items={traffic.devices}
              maxVisible={5}
              barColorClass="bg-olive/75"
            />
            <MetricCard
              title="Браузери"
              icon={<Compass className="h-3.5 w-3.5" />}
              items={traffic.browsers}
              maxVisible={5}
              barColorClass="bg-olive/75"
            />
            <MetricCard
              title="Операційні системи"
              icon={<Laptop className="h-3.5 w-3.5" />}
              items={traffic.osList}
              maxVisible={5}
              barColorClass="bg-olive/75"
            />
          </div>
        </div>
      )}
    </section>
  );
}
