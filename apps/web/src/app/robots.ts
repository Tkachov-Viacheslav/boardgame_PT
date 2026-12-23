import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ?? 'https://pixel-table-space.vercel.app';

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/room/', '/tournament/'],
    },
    sitemap: new URL('/sitemap.xml', siteUrl).toString(),
  };
}
