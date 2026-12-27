'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertCircle, Loader2 } from 'lucide-react';
import { consumeAuthReturnPath } from '@/components/auth/AuthProvider';
import { getSupabaseBrowserClient } from '@/lib/supabaseClient';

export default function AuthCallbackPage(): React.JSX.Element {
  const router = useRouter();
  const [errorUk, setErrorUk] = useState<string | null>(null);

  useEffect(() => {
    const completeAuth = async (): Promise<void> => {
      const client = getSupabaseBrowserClient();
      if (!client) {
        setErrorUk('Supabase не налаштовано в цьому середовищі.');
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const oauthError = params.get('error_description') ?? params.get('error');
      if (oauthError) {
        setErrorUk(`Не вдалося завершити вхід через Discord: ${oauthError}`);
        return;
      }

      const { data: existingSession } = await client.auth.getSession();
      if (existingSession.session) {
        router.replace(consumeAuthReturnPath());
        return;
      }

      const code = params.get('code');
      if (code) {
        const { error } = await client.auth.exchangeCodeForSession(code);
        if (error) {
          const { data: afterSession } = await client.auth.getSession();
          if (!afterSession.session) {
            setErrorUk(
              'Посилання авторизації застаріло або некоректне. Спробуйте увійти ще раз.',
            );
            return;
          }
        }
      }

      const nextPath = consumeAuthReturnPath();
      router.replace(nextPath);
    };

    void completeAuth();
  }, [router]);

  if (errorUk) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-canvas p-4">
        <div className="w-full max-w-md rounded-3xl border border-borderWarm bg-surface p-7 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-terracotta/12 text-terracotta">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-serif text-xl font-semibold text-textPrimary">
            Помилка авторизації
          </h1>
          <p className="mt-2 text-sm text-textMuted">{errorUk}</p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-onAccent transition hover:bg-terracottaHover"
          >
            На головну
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-canvas p-4 text-center">
      <Loader2 className="h-7 w-7 animate-spin text-terracotta" />
      <p className="font-serif text-lg font-medium text-textPrimary">
        Завершуємо вхід через Discord…
      </p>
    </div>
  );
}
