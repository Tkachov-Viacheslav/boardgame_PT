'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  EyeOff,
  Loader2,
  RotateCcw,
  Server,
  Trash2,
} from 'lucide-react';
import type {
  AdminErrorItem,
  AdminErrorStatus,
  AdminErrorStatusFilter,
  AdminServerErrorEntry,
} from '@/lib/adminClient';

interface AdminBugLogSectionProps {
  posthogConfigured: boolean;
  clientErrors: AdminErrorItem[];
  errorFilter: AdminErrorStatusFilter;
  onChangeErrorFilter: (next: AdminErrorStatusFilter) => void;
  onUpdatePostHogStatus: (issueId: string, status: AdminErrorStatus) => Promise<void>;
  serverErrors: AdminServerErrorEntry[];
  onClearServerErrors: () => Promise<void>;
  actionErrorUk: string | null;
}

function formatDateTime(input: string | number): string {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return String(input);
  return d.toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function EnvironmentBadge({
  environment,
  hosts,
}: {
  environment: AdminErrorItem['environment'];
  hosts: string[];
}): React.JSX.Element | null {
  if (environment === 'unknown') return null;
  const hostTitle = hosts.join(', ');
  if (environment === 'local') {
    return (
      <span
        title={hostTitle || 'localhost'}
        className="rounded-md border border-borderWarm bg-canvas px-1.5 py-0.5 font-mono text-[11px] font-medium text-textMuted"
      >
        localhost
      </span>
    );
  }
  if (environment === 'prod') {
    const prodHost = hosts[0];
    return (
      <span
        title={hostTitle}
        className="rounded-md bg-olive/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-olive"
      >
        {prodHost ? `Сайт · ${prodHost}` : 'Сайт'}
      </span>
    );
  }
  return (
    <span
      title={hostTitle}
      className="rounded-md bg-terracotta/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-terracotta"
    >
      Сайт + localhost
    </span>
  );
}

function ClientIssueRow({
  issue,
  busy,
  onUpdateStatus,
}: {
  issue: AdminErrorItem;
  busy: boolean;
  onUpdateStatus: (issueId: string, status: AdminErrorStatus) => void;
}): React.JSX.Element {
  return (
    <li className="rounded-xl border border-borderWarm/80 bg-surface p-3 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {issue.type && (
              <span className="rounded-md bg-terracotta/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-terracotta">
                {issue.type}
              </span>
            )}
            <EnvironmentBadge environment={issue.environment} hosts={issue.hosts ?? []} />
            {issue.pathname && (
              <span className="rounded-md bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-textMuted">
                {issue.pathname}
              </span>
            )}
          </div>
          <p className="break-words font-mono text-xs text-textPrimary">{issue.message}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-textMuted">
            <span className="font-mono font-semibold text-terracotta">×{issue.count}</span>
            {issue.users > 0 && <span>Користувачів: {issue.users}</span>}
            {issue.lastSeen && <span>Востаннє: {formatDateTime(issue.lastSeen)}</span>}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {issue.id && issue.status === 'active' && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => onUpdateStatus(issue.id!, 'resolved')}
                className="inline-flex items-center gap-1 rounded-lg border border-olive/40 bg-olive/10 px-2.5 py-1 text-[11px] font-semibold text-olive transition hover:bg-olive/20 disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                Вирішено
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onUpdateStatus(issue.id!, 'suppressed')}
                title="Ігнорувати помилку"
                className="inline-flex items-center gap-1 rounded-lg border border-borderWarm bg-canvas px-2 py-1 text-[11px] font-medium text-textMuted transition hover:text-textPrimary disabled:opacity-50"
              >
                <EyeOff className="h-3 w-3" />
                Ігнор
              </button>
            </>
          )}
          {issue.id && issue.status !== 'active' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onUpdateStatus(issue.id!, 'active')}
              className="inline-flex items-center gap-1 rounded-lg border border-borderWarm bg-canvas px-2.5 py-1 text-[11px] font-medium text-textPrimary transition hover:bg-table disabled:opacity-50"
            >
              <RotateCcw className="h-3 w-3" />
              Повернути
            </button>
          )}
          {issue.posthogUrl && (
            <a
              href={issue.posthogUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-borderWarm bg-canvas px-2 py-1 text-[11px] font-medium text-textPrimary transition hover:bg-table"
            >
              PostHog
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>
    </li>
  );
}

function ServerErrorRow({ entry }: { entry: AdminServerErrorEntry }): React.JSX.Element {
  const [showStack, setShowStack] = useState(false);

  return (
    <li className="rounded-xl border border-borderWarm/80 bg-surface p-3 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md bg-terracotta/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-terracotta">
              {entry.source}
            </span>
            {entry.context && (
              <span className="rounded-md bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-textMuted">
                {entry.context}
              </span>
            )}
          </div>
          <p className="break-words font-mono text-xs text-textPrimary">{entry.message}</p>
        </div>

        <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] text-textMuted">
          <span>{formatDateTime(entry.timestampMs)}</span>
          <span className="rounded bg-terracotta/10 px-1.5 py-0.5 font-semibold text-terracotta">
            ×{entry.count}
          </span>
        </div>
      </div>

      {entry.stack && (
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setShowStack((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-textMuted transition hover:text-textPrimary"
          >
            {showStack ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            {showStack ? 'Сховати stack trace' : 'Показати stack trace'}
          </button>
          {showStack && (
            <pre className="mt-1.5 max-h-48 overflow-auto rounded-lg border border-borderWarm/70 bg-canvas p-2.5 font-mono text-[11px] leading-relaxed text-textMuted">
              {entry.stack}
            </pre>
          )}
        </div>
      )}
    </li>
  );
}

export function AdminBugLogSection({
  posthogConfigured,
  clientErrors,
  errorFilter,
  onChangeErrorFilter,
  onUpdatePostHogStatus,
  serverErrors,
  onClearServerErrors,
  actionErrorUk,
}: AdminBugLogSectionProps): React.JSX.Element {
  const [activeTab, setActiveTab] = useState<'client' | 'server'>('client');
  const [envFilter, setEnvFilter] = useState<'all' | 'prod' | 'local'>('all');
  const [busyIssueId, setBusyIssueId] = useState<string | null>(null);
  const [clearingServer, setClearingServer] = useState(false);

  const visibleClientErrors = clientErrors.filter((issue) => {
    if (envFilter === 'all') return true;
    if (envFilter === 'prod') return issue.environment === 'prod' || issue.environment === 'mixed';
    return issue.environment === 'local' || issue.environment === 'mixed';
  });

  const handleUpdate = async (issueId: string, status: AdminErrorStatus): Promise<void> => {
    setBusyIssueId(issueId);
    try {
      await onUpdatePostHogStatus(issueId, status);
    } finally {
      setBusyIssueId(null);
    }
  };

  const handleClearServer = async (): Promise<void> => {
    setClearingServer(true);
    try {
      await onClearServerErrors();
    } finally {
      setClearingServer(false);
    }
  };

  return (
    <section className="rounded-2xl border border-borderWarm bg-surface p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-terracotta" />
          <h2 className="font-serif text-lg font-bold text-textPrimary">Баг-лог</h2>
        </div>

        <div className="inline-flex rounded-xl border border-borderWarm bg-canvas p-1 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('client')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-semibold transition ${
              activeTab === 'client'
                ? 'bg-terracotta text-white'
                : 'text-textMuted hover:text-textPrimary'
            }`}
          >
            Клієнт (PostHog)
            <span className="rounded-md bg-black/10 px-1.5 py-0.5 font-mono text-[10px]">
              {clientErrors.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('server')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-semibold transition ${
              activeTab === 'server'
                ? 'bg-terracotta text-white'
                : 'text-textMuted hover:text-textPrimary'
            }`}
          >
            <Server className="h-3.5 w-3.5" />
            Сервер (RAM)
            <span className="rounded-md bg-black/10 px-1.5 py-0.5 font-mono text-[10px]">
              {serverErrors.length}
            </span>
          </button>
        </div>
      </div>

      {actionErrorUk && (
        <p className="mt-3 rounded-xl border border-terracotta/30 bg-terracotta/10 px-3 py-2 text-xs text-terracotta">
          {actionErrorUk}
        </p>
      )}

      {activeTab === 'client' ? (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex gap-1.5">
                {(
                  [
                    { id: 'active', label: 'Активні' },
                    { id: 'resolved', label: 'Вирішені' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeErrorFilter(item.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      errorFilter === item.id
                        ? 'bg-olive text-white'
                        : 'border border-borderWarm bg-canvas text-textMuted hover:text-textPrimary'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="inline-flex rounded-lg border border-borderWarm bg-canvas p-0.5 text-[11px]">
                {(
                  [
                    { id: 'all', label: 'Усі' },
                    { id: 'prod', label: 'Сайт' },
                    { id: 'local', label: 'Localhost' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setEnvFilter(item.id)}
                    className={`rounded-md px-2 py-0.5 font-semibold transition ${
                      envFilter === item.id
                        ? 'bg-surface text-textPrimary shadow-sm'
                        : 'text-textMuted hover:text-textPrimary'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
            <span className="text-[11px] text-textMuted">
              Помилки зі статусом «Вирішено» не потрапляють у список активних
            </span>
          </div>

          {!posthogConfigured ? (
            <p className="rounded-xl border border-borderWarm/70 bg-canvas p-3 text-xs text-textMuted">
              PostHog не підключено — налаштуйте <code className="font-mono">POSTHOG_PERSONAL_API_KEY</code> та{' '}
              <code className="font-mono">POSTHOG_PROJECT_ID</code>.
            </p>
          ) : visibleClientErrors.length === 0 ? (
            <div className="rounded-xl border border-olive/30 bg-olive/10 p-3.5 text-xs text-olive">
              {errorFilter === 'active'
                ? 'Активних помилок клієнта за цим фільтром немає.'
                : 'Вирішених помилок за цим фільтром немає.'}
            </div>
          ) : (
            <ul className="space-y-2">
              {visibleClientErrors.map((issue, idx) => (
                <ClientIssueRow
                  key={issue.id ?? `${issue.message}-${issue.lastSeen}-${idx}`}
                  issue={issue}
                  busy={busyIssueId === issue.id}
                  onUpdateStatus={(id, status) => {
                    void handleUpdate(id, status);
                  }}
                />
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-textMuted">
              Останні винятки HTTP / Socket.IO у пам'яті сервера (дедуплікація за 10 хв)
            </span>
            {serverErrors.length > 0 && (
              <button
                type="button"
                disabled={clearingServer}
                onClick={() => {
                  void handleClearServer();
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-borderWarm bg-canvas px-2.5 py-1 text-xs font-semibold text-textMuted transition hover:text-terracotta disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Очистити
              </button>
            )}
          </div>

          {serverErrors.length === 0 ? (
            <div className="rounded-xl border border-olive/30 bg-olive/10 p-3.5 text-xs text-olive">
              Серверних помилок з моменту запуску не зафіксовано.
            </div>
          ) : (
            <ul className="space-y-2">
              {serverErrors.map((entry) => (
                <ServerErrorRow key={entry.id} entry={entry} />
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
