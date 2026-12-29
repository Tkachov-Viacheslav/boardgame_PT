import type { Metadata, Viewport } from 'next';
import { Literata, Manrope } from 'next/font/google';
import Script from 'next/script';
import type { ReactNode } from 'react';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { Analytics } from '@vercel/analytics/next';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { FriendsPresenceProvider } from '@/components/auth/FriendsPresenceProvider';
import { PublicProfileModalProvider } from '@/components/auth/PublicProfileModal';
import './globals.css';

const literata = Literata({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-literata',
  display: 'swap',
});

const manrope = Manrope({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-manrope',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'PIXEL TABLE SPACE — Онлайн-настілки з друзями',
  description:
    'Грайте онлайн у 17 настільних і карткових ігор українською: створюйте кімнати без реєстрації, запрошуйте друзів або грайте з AI-ботами.',
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? 'https://pixel-table-space.vercel.app',
  ),
  openGraph: {
    title: 'PIXEL TABLE SPACE — Онлайн-настілки з друзями',
    type: 'website',
    locale: 'uk_UA',
    siteName: 'PIXEL TABLE SPACE',
    images: [
      {
        url: '/games/checkers.webp',
        width: 1024,
        height: 1024,
        alt: 'Сова грає в шашки на дерев’яній дошці',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PIXEL TABLE SPACE — Онлайн-настілки з друзями',
    images: ['/games/checkers.webp'],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F6F1E7' },
    { media: '(prefers-color-scheme: dark)', color: '#181411' },
  ],
};

const THEME_INIT_SCRIPT = `(function(){try{var p=localStorage.getItem('boardgame_theme');var d=p==='dark'||(p!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;if(d){r.classList.add('dark');r.style.colorScheme='dark';}else{r.classList.remove('dark');r.style.colorScheme='light';}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const posthogKey = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim();
  const posthogHost = (
    process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || 'https://eu.i.posthog.com'
  ).replace(/\/+$/, '');
  const posthogSnippet = posthogKey
    ? `!function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture captureException register register_once unregister opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing reset isFeatureEnabled getFeatureFlag getFeatureFlagPayload reloadFeatureFlags group identify setPersonProperties".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);posthog.init(${JSON.stringify(posthogKey)},{api_host:${JSON.stringify(posthogHost)},person_profiles:'identified_only',capture_exceptions:true,enable_heatmaps:true});`
    : null;

  return (
    <html
      lang="uk"
      suppressHydrationWarning
      className={`${literata.variable} ${manrope.variable}`}
    >
      <body className="min-h-[100dvh] bg-canvas font-sans text-textPrimary antialiased">
        <Script id="theme-init" strategy="beforeInteractive">
          {THEME_INIT_SCRIPT}
        </Script>
        <AuthProvider>
          <FriendsPresenceProvider>
            <PublicProfileModalProvider>{children}</PublicProfileModalProvider>
          </FriendsPresenceProvider>
        </AuthProvider>
        <SpeedInsights />
        <Analytics />
        {posthogSnippet && (
          <Script id="posthog-init" strategy="lazyOnload">
            {posthogSnippet}
          </Script>
        )}
      </body>
    </html>
  );
}
