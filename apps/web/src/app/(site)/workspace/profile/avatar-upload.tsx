'use client';

import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { Avatar } from '@/components/avatar';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { prepareImage } from '@/lib/prepare-image';
import { useAction } from '@/lib/use-action';

/** Profile photo: upload or remove. Without one, Pip stands in everywhere your face would be. */
export function AvatarUpload({ src, uploaded }: { src: string | null; uploaded: boolean }) {
  const t = useTranslations('Profile');
  const { run, busy, error } = useAction();
  const file = useRef<HTMLInputElement>(null);
  return (
    <section aria-labelledby="photo-h" className="flex flex-wrap items-center gap-5">
      <Avatar src={src} size={88} className="ring-1 ring-border" />
      <div className="min-w-0 flex-1 space-y-2">
        <h2 id="photo-h" className="font-medium">
          {t('photo')}
        </h2>
        <p className="max-w-[56ch] text-sm text-muted-foreground">{t(src ? 'photoHelp' : 'photoPip')}</p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={file}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              const fd = new FormData();
              fd.set('file', await prepareImage(f, 1024), f.name);
              await run(() => api('/api/v1/me/avatar', { method: 'POST', body: fd }));
            }}
          />
          <Button type="button" variant="outline" disabled={busy} onClick={() => file.current?.click()}>
            {busy ? <Loader2 aria-hidden className="animate-spin" /> : <ImagePlus aria-hidden />}
            {t(uploaded ? 'photoChange' : 'photoUpload')}
          </Button>
          {uploaded && (
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => run(() => api('/api/v1/me/avatar', { method: 'DELETE' }))}
            >
              <Trash2 aria-hidden />
              {t('photoRemove')}
            </Button>
          )}
        </div>
        <FormError code={error} />
      </div>
    </section>
  );
}
