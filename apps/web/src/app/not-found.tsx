import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PipeMosaic } from '@/components/brand/pipe-mosaic';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { buttonVariants } from '@/components/ui/button';

/** Any address we don't serve: Pip, looking puzzled in its pipes, and two ways back. */
export default async function NotFound() {
  const t = await getTranslations('NotFound');
  return (
    <>
      <SiteHeader />
      <main
        id="main"
        className="mx-auto grid w-full max-w-7xl flex-1 items-center gap-10 px-5 py-16 sm:px-8 lg:grid-cols-2 lg:py-24"
      >
        <div className="space-y-5">
          <p className="font-mono text-sm text-muted-foreground">404</p>
          <h1 className="text-4xl font-medium tracking-[-0.02em] text-balance sm:text-5xl">{t('title')}</h1>
          <p className="max-w-[48ch] text-lg text-muted-foreground">{t('body')}</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/" className={buttonVariants({ size: 'lg' })}>
              {t('home')}
            </Link>
            <Link href="/explore" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
              {t('explore')}
              <ArrowRight aria-hidden data-icon="inline-end" className="size-4" />
            </Link>
          </div>
        </div>
        <PipeMosaic
          seed={404}
          mood="concerned"
          cols={10}
          rows={7}
          density={0.6}
          className="mx-auto w-full max-w-md lg:max-w-none"
        />
      </main>
      <SiteFooter />
    </>
  );
}
