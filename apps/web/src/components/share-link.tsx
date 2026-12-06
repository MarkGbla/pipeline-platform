'use client';

import { Check, Share2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { buttonVariants } from '@/components/ui/button';

/** Shares a page: the system share sheet on phones, otherwise copies the full link and says so. */
export function ShareLink({ path, title, label }: { path: string; title: string; label?: string }) {
  const t = useTranslations('Public');
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={buttonVariants({ variant: 'outline', size: 'lg' })}
      onClick={async () => {
        const url = new URL(path, window.location.origin).toString();
        if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
          // A dismissed share sheet rejects; nothing to report.
          await navigator.share({ title, url }).catch(() => undefined);
          return;
        }
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2400);
      }}
    >
      {copied ? <Check aria-hidden className="text-primary" /> : <Share2 aria-hidden />}
      {label ?? t('share')}
      <span role="status" className="sr-only">
        {copied ? t('shareCopied') : ''}
      </span>
    </button>
  );
}
