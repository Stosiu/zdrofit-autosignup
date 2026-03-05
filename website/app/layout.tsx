import type { Metadata } from 'next';
import { I18nProvider } from './i18n/context';
import './globals.css';

const SITE_URL = 'https://zdrofit.stosiu.dev';
const TITLE = 'zdrofit-autosignup — Automated Class Booking for Zdrofit';
const DESCRIPTION =
  'Never miss a fully-booked gym class again. Automated booking for Zdrofit with countdown timer and instant reservation the moment registration opens.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    'zdrofit',
    'gym booking',
    'automated booking',
    'fitness class',
    'zdrofit autosignup',
    'class reservation',
    'workout booking',
  ],
  authors: [{ name: 'stosiu' }],
  robots: { index: true, follow: true },
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: SITE_URL,
    title: TITLE,
    description: DESCRIPTION,
    siteName: 'zdrofit-autosignup',
    locale: 'en_US',
    images: [{ url: '/og.png', width: 1200, height: 630, alt: TITLE }],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: ['/og.png'],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600;700&family=Instrument+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
