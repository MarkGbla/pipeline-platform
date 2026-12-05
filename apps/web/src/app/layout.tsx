import type { Metadata } from 'next';
import { Space_Grotesk } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { cn } from '@/lib/utils';
import './globals.css';

// Self-hosted at build time by next/font: no request to Google from the visitor's browser.
const grotesk = Space_Grotesk({ subsets: ['latin'], variable: '--font-sans' });

export const metadata: Metadata = {
  title: 'Pipeline',
  description: 'Pipeline helps open-source projects meet the Digital Public Goods Standard.',
};
export const viewport = { themeColor: '#000000', colorScheme: 'dark' as const };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('Nav');
  return (
    <html lang={await getLocale()} className={cn('dark font-sans', grotesk.variable)}>
      <body className="flex min-h-dvh flex-col bg-background text-foreground antialiased">
        <NextIntlClientProvider>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
          >
            {t('skip')}
          </a>
          <SiteHeader />
          <div id="main" className="flex-1">
            {children}
          </div>
          <SiteFooter />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
