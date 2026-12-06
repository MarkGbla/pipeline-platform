import type { Metadata } from 'next';
import { Space_Grotesk } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { PipWatcher } from '@/components/brand/pip-watcher';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { pickClientMessages } from '@/i18n/client-namespaces';
import { siteUrl } from '@/lib/seo';
import { cn } from '@/lib/utils';
import './globals.css';

// Self-hosted at build time by next/font: no request to Google from the visitor's browser.
const grotesk = Space_Grotesk({ subsets: ['latin'], variable: '--font-sans' });

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Meta.home');
  return {
    metadataBase: siteUrl(),
    // Pages give their own name; the template adds the brand. The home page uses an absolute title.
    title: { default: t('title'), template: '%s · Pipeline' },
    description: t('description'),
    applicationName: 'Pipeline',
    twitter: { card: 'summary_large_image' },
  };
}
export const viewport = { themeColor: '#000000', colorScheme: 'dark' as const };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('Nav');
  return (
    <html lang={await getLocale()} className={cn('dark font-sans', grotesk.variable)}>
      <body className="flex min-h-dvh flex-col bg-background text-foreground antialiased">
        <NextIntlClientProvider messages={pickClientMessages(await getMessages())}>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
          >
            {t('skip')}
          </a>
          {children}
          <PipWatcher />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
