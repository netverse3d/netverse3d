import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { DEFAULT_LOCALE, PREVIEW_LOCALE } from '../src/ui/text/locale-catalog.ts';
import { LocaleProvider } from '../src/ui/text/locale-provider.tsx';
import { vi } from '../src/ui/text/vi.ts';
import '@netverse/ui/tokens.css';
import '@netverse/ui/components.css';
import './globals.css';

export const metadata: Metadata = {
  title: vi.app.title,
  description: vi.app.description,
  manifest: '/manifest.json',
  referrer: 'no-referrer',
  icons: {
    icon: '/pwa/icon-192.png',
    apple: '/pwa/apple-touch-icon.png',
  },
};

export const viewport: Viewport = { themeColor: '#0d0a18' };

export default function RootLayout({ children }: { children: ReactNode }) {
  const locale = process.env.NETVERSE_LOCALE_PREVIEW === '1' ? PREVIEW_LOCALE : DEFAULT_LOCALE;
  return (
    <html lang={locale}>
      <body>
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
