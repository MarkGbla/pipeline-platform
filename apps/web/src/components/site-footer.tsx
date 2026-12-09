import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Wordmark } from './brand/wordmark';
import { Partners } from './partners';
import styles from './site-footer.module.css';

// Pipeline's own source code (public). Update if the repository moves.
export const REPO = 'https://github.com/saidubundukamara/pipeline-platform';

export async function SiteFooter() {
  const t = await getTranslations('Footer');
  const cols = [
    {
      title: t('product'),
      links: [
        ['/explore', t('explore')],
        ['/tasks', t('tasks')],
        ['/tour', t('tour')],
        ['/workspace/projects/new', t('register')],
      ],
    },
    {
      title: t('about'),
      links: [
        ['/about', t('aboutPipeline')],
        ['/digital-public-goods', t('dpg')],
        ['/compliance', t('compliance')],
        ['/guidelines', t('guidelines')],
        [REPO, t('source')],
      ],
    },
    {
      title: t('legal'),
      links: [
        ['/privacy', t('privacy')],
        ['/terms', t('terms')],
        ['/cookies', t('cookies')],
        ['/dpa', t('dpa')],
      ],
    },
  ] as const;
  return (
    <footer className="mt-24 border-t border-border bg-surface">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-xs space-y-4">
          <Wordmark className="h-3.5 w-auto text-primary" />
          <p className="text-sm text-muted-foreground">{t('blurb')}</p>
          <Partners label={t('partners')} size={40} />
        </div>
        {cols.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <h2 className="text-sm font-medium">{c.title}</h2>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              {c.links.map(([href, label]) => (
                <li key={href}>
                  {href.startsWith('http') ? (
                    <a
                      href={href}
                      rel="noopener noreferrer"
                      target="_blank"
                      className="hover:text-foreground"
                    >
                      {label}
                    </a>
                  ) : (
                    <Link href={href} className="hover:text-foreground">
                      {label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div aria-hidden className={`mx-auto max-w-7xl px-5 sm:px-8 ${styles.signature}`}>
        <Wordmark className={`block h-auto w-full ${styles.stripedWordmark}`} />
      </div>
      <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-2 border-t border-border px-5 py-5 text-xs text-muted-foreground sm:px-8">
        <p>{t('owner')}</p>
        <p>{t('notCertified')}</p>
      </div>
    </footer>
  );
}
