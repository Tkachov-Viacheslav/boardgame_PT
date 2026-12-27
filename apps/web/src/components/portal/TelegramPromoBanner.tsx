import { ArrowUpRight } from 'lucide-react';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';

export const TELEGRAM_CHANNEL_URL = 'https://t.me/pixel_table_space_dnu';
export const TELEGRAM_CHANNEL_HANDLE = '@pixel_table_space_dnu';
export const TELEGRAM_AVATAR_SRC = '/telegram-pts-avatar.png';

function TelegramIcon({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M21.2 4.4 2.9 11.5c-1.2.5-1.2 1.2-.2 1.5l4.7 1.5 10.8-6.8c.5-.3 1-.1.6.2l-8.8 7.9-.3 4.8c.5 0 .7-.2 1-.5l2.3-2.2 4.8 3.5c.9.5 1.5.2 1.7-.8l3.1-14.7c.3-1.3-.5-1.9-1.4-1.5Z" />
    </svg>
  );
}

export function TelegramPromoBanner(): React.JSX.Element {
  return (
    <section
      aria-label="Telegram-канал Pixel Table Space"
      className="mb-6 w-full max-w-3xl"
    >
      <a
        href={TELEGRAM_CHANNEL_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="group relative flex flex-col gap-3 overflow-hidden rounded-2xl border border-borderWarm bg-surface px-4 py-3 shadow-[0_10px_28px_-16px_rgba(58,44,32,0.2)] transition duration-200 hover:-translate-y-0.5 hover:border-[#1B6CA8]/45 hover:shadow-[0_14px_32px_-16px_rgba(27,108,168,0.22)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:shadow-[0_12px_30px_-16px_rgba(0,0,0,0.55)] dark:hover:border-[#3A95D8]/45 sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:px-5 sm:py-3.5"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_92%_50%,rgba(27,108,168,0.08),transparent_55%)] dark:bg-[radial-gradient(circle_at_92%_50%,rgba(58,149,216,0.12),transparent_55%)]"
        />

        <div className="relative flex min-w-0 items-center gap-3">
          <div className="relative shrink-0">
            <AdaptiveImage
              src={TELEGRAM_AVATAR_SRC}
              alt="Аватар Telegram-каналу Pixel Table Space"
              width={52}
              height={52}
              sizes="(max-width: 640px) 48px, 52px"
              priority
              className="h-12 w-12 rounded-xl border border-borderWarm bg-[#16161A] object-cover shadow-sm transition duration-200 group-hover:scale-[1.03] motion-reduce:transition-none sm:h-[52px] sm:w-[52px]"
            />
            <span
              aria-hidden="true"
              className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#1B6CA8] text-[#FFFDF8] ring-2 ring-surface"
            >
              <TelegramIcon className="h-3 w-3" />
            </span>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h2 className="font-serif text-base font-semibold text-textPrimary sm:text-lg">
                Pixel Table Space у Telegram
              </h2>
              <span className="inline-flex items-center rounded-lg border border-borderWarm bg-canvas px-2 py-0.5 text-[11px] font-semibold text-textMuted">
                {TELEGRAM_CHANNEL_HANDLE}
              </span>
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-textMuted">
              Портал створено за підтримки спілки Pixel Table Space — тут ви
              знайдете анонси івентів та оновлення порталу.
            </p>
          </div>
        </div>

        <span className="relative inline-flex h-9 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#1B6CA8] px-4 text-xs font-semibold text-[#FFFDF8] shadow-[0_4px_12px_rgba(27,108,168,0.24)] transition group-hover:bg-[#165A8E] motion-reduce:transition-none sm:h-10 sm:w-auto sm:text-sm">
          <TelegramIcon className="h-4 w-4 shrink-0" />
          <span>Підписатися</span>
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-85 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none" />
        </span>
      </a>
    </section>
  );
}
