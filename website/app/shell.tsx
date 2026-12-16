import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { SITE_URL, content, type Locale } from './content';
import { KitScripts } from './kit-scripts';

const STYLES = [
  '/assets/system.css',
  '/assets/ui/cards.css',
  '/assets/motion/motion.css',
  '/assets/backgrounds/backgrounds.css',
  '/assets/layout/layout.css',
  '/assets/icons/icon.css',
  '/site.css',
];

const MODULES = ['/assets/moments/moments.js', '/assets/moments/lib.js', '/assets/moments/word-highlight/moment.js'];

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#efe9e0',
};

export function metadataFor(locale: Locale): Metadata {
  const { title, description } = content[locale].meta;
  const path = locale === 'en' ? '/' : '/pl/';
  return {
    metadataBase: new URL(SITE_URL),
    title,
    description,
    alternates: { canonical: path, languages: { en: '/', pl: '/pl/' } },
    openGraph: {
      type: 'website',
      url: path,
      title,
      description,
      siteName: 'Zdrofit Auto',
      locale: locale === 'en' ? 'en_US' : 'pl_PL',
      images: [{ url: '/share.jpg', width: 1440, height: 900 }],
    },
    twitter: { card: 'summary_large_image', title, description, images: ['/share.jpg'] },
    other: { 'site-kind': 'software', 'page-type': 'software' },
  };
}

export function Shell({ locale, children }: { locale: Locale; children: ReactNode }) {
  return (
    <html
      lang={locale}
      data-type="software"
      data-radius="soft"
      data-ground="sand"
      data-buttons="solid"
      data-motion=""
      suppressHydrationWarning
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400..700&family=JetBrains+Mono:wght@400..500&display=swap"
        />
        {STYLES.map((href) => (
          <link key={href} rel="stylesheet" href={href} />
        ))}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "document.documentElement.classList.add('m-enter','mo-js');setTimeout(()=>document.documentElement.classList.add('m-enter-done'),700);setTimeout(()=>document.documentElement.classList.add('mo-safe'),2500)",
          }}
        />
        <script src="/assets/backgrounds/backgrounds.js" />
        {MODULES.map((href) => (
          <link key={href} rel="modulepreload" href={href} />
        ))}
      </head>
      <body>
        {children}
        <KitScripts />
      </body>
    </html>
  );
}
