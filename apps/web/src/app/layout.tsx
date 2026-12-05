import type { Metadata } from 'next';
import { Geist } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { SiteHeader } from '@/components/site-header';
import { cn } from '@/lib/utils';
import './globals.css';

const geist = Geist({ subsets: ['latin'], variable: '--font-sans' });

export const metadata: Metadata = { title: 'Pipeline', description: 'Accelerating digital public goods.' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('Nav');
  return (
    <html lang={await getLocale()} className={cn('font-sans', geist.variable)}>
      <body className="min-h-dvh bg-background text-foreground antialiased">
        <NextIntlClientProvider>
          <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:p-2">
            {t('skip')}
          </a>
          <SiteHeader />
          <div id="main">{children}</div>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
