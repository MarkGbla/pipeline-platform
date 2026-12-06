'use client';

import { ArrowDown, ArrowUp, ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { api, ApiError } from '@/lib/api';
import { useAction } from '@/lib/use-action';
import { EmptyState } from '@/components/empty-state';

type Kind = 'DESKTOP' | 'MOBILE' | 'PHOTO';
type Media = { id: string; kind: Kind; caption: string; width: number; height: number; position: number };
const KINDS: Kind[] = ['DESKTOP', 'MOBILE', 'PHOTO'];
const MAX_BYTES = 4 * 1024 * 1024;
const MAX_EDGE = 2400;

/** Keeps uploads under the server limit: large or oversized images are redrawn as WebP in the browser first. */
async function prepare(file: File): Promise<Blob> {
  if (file.size <= MAX_BYTES && ['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return file;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, fail) =>
    canvas.toBlob((b) => (b ? ok(b) : fail(new Error('encode'))), 'image/webp', 0.85),
  );
}

export function ShowcaseEditor({
  projectId,
  media,
  demoVideoUrl,
  canEdit,
  limit,
}: {
  projectId: string;
  media: Media[];
  demoVideoUrl: string | null;
  canEdit: boolean;
  limit: number;
}) {
  const t = useTranslations('Showcase');
  const router = useRouter();
  const [kind, setKind] = useState<Kind>('DESKTOP');
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const base = `/api/v1/projects/${projectId}/media`;
  const room = limit - media.length;

  async function upload(files: File[]) {
    const batch = files.filter((f) => f.type.startsWith('image/')).slice(0, room);
    if (!batch.length) return;
    setUploadError(null);
    setProgress({ done: 0, total: batch.length });
    for (const [i, f] of batch.entries()) {
      try {
        const fd = new FormData();
        fd.set('file', await prepare(f), f.name);
        fd.set('kind', kind);
        await api(base, { method: 'POST', body: fd });
      } catch (e) {
        setUploadError(e instanceof ApiError ? e.code : 'media.not_an_image');
      }
      setProgress({ done: i + 1, total: batch.length });
    }
    setProgress(null);
    router.refresh();
  }

  return (
    <div className="space-y-10">
      {canEdit && (
        <section aria-labelledby="add-h" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h3 id="add-h" className="text-lg font-medium">
              {t('add')}
            </h3>
            <p className="text-sm text-muted-foreground" data-num>
              {t('count', { n: media.length, max: limit })}
            </p>
          </div>
          <fieldset className="flex flex-wrap items-center gap-2">
            <legend className="mb-2 text-sm text-muted-foreground">{t('kindLabel')}</legend>
            {KINDS.map((k) => (
              <label
                key={k}
                className="cursor-pointer rounded-full border border-[#3a3a3a] px-3.5 py-1.5 text-sm text-muted-foreground transition-colors has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:outline-primary"
              >
                <input
                  type="radio"
                  name="kind"
                  value={k}
                  checked={kind === k}
                  onChange={() => setKind(k)}
                  className="sr-only"
                />
                {t(`kinds.${k}`)}
              </label>
            ))}
          </fieldset>
          {room > 0 ? (
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                void upload([...e.dataTransfer.files]);
              }}
              className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors has-focus-visible:border-primary ${
                dragging ? 'border-primary bg-primary/5' : 'border-[#3a3a3a] hover:border-[#555]'
              }`}
            >
              {progress ? (
                <Loader2 aria-hidden className="size-6 animate-spin text-primary" />
              ) : (
                <ImagePlus aria-hidden className="size-6 text-muted-foreground" />
              )}
              <span className="font-medium" aria-live="polite">
                {progress ? t('uploading', progress) : t('drop')}
              </span>
              <span className="text-sm text-muted-foreground">{t('formats')}</span>
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp"
                disabled={!!progress}
                className="sr-only"
                onChange={(e) => {
                  void upload([...(e.target.files ?? [])]);
                  e.target.value = '';
                }}
              />
            </label>
          ) : (
            <p className="rounded-2xl border border-dashed border-[#3a3a3a] p-6 text-muted-foreground">
              {t('full', { max: limit })}
            </p>
          )}
          <p className="text-sm text-muted-foreground">{t('rights')}</p>
          <FormError code={uploadError} />
        </section>
      )}

      <section aria-label={t('title')}>
        {media.length === 0 ? (
          <EmptyState size="sm" seed={37} title={t('empty')} />
        ) : (
          <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {media.map((m, i) => (
              <Item key={m.id} m={m} i={i} all={media} base={base} canEdit={canEdit} />
            ))}
          </ol>
        )}
      </section>

      <DemoVideo projectId={projectId} initial={demoVideoUrl} canEdit={canEdit} />
    </div>
  );
}

function Item({
  m,
  i,
  all,
  base,
  canEdit,
}: {
  m: Media;
  i: number;
  all: Media[];
  base: string;
  canEdit: boolean;
}) {
  const t = useTranslations('Showcase');
  const { run, busy, error } = useAction();
  const [caption, setCaption] = useState(m.caption);
  const [confirming, setConfirming] = useState(false);
  const patch = (id: string, body: object) => api(`${base}/${id}`, { method: 'PATCH', body });
  // Reorder by rewriting index-based positions for every item that moves.
  const move = (to: number) =>
    run(async () => {
      const order = [...all];
      order.splice(to, 0, ...order.splice(i, 1));
      for (const [n, x] of order.entries()) if (x.position !== n) await patch(x.id, { position: n });
    });
  const phone = m.kind === 'MOBILE';
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex h-56 items-center justify-center bg-[#0b0b0b] p-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- served by our own route, already sized */}
        <img
          src={`${base}/${m.id}`}
          alt={m.caption}
          width={m.width}
          height={m.height}
          loading="lazy"
          className={`max-h-full w-auto object-contain ${phone ? 'rounded-xl' : 'rounded-md'}`}
        />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <label className="block text-xs text-muted-foreground">
          {t('caption')}
          <input
            value={caption}
            maxLength={200}
            disabled={!canEdit}
            placeholder={t('captionPlaceholder')}
            onChange={(e) => setCaption(e.target.value)}
            onBlur={() => caption !== m.caption && run(() => patch(m.id, { caption }))}
            className="field mt-1 w-full text-sm text-foreground"
          />
        </label>
        <label className="block text-xs text-muted-foreground">
          {t('type')}
          <select
            value={m.kind}
            disabled={!canEdit || busy}
            onChange={(e) => run(() => patch(m.id, { kind: e.target.value }))}
            className="field mt-1 w-full text-sm text-foreground"
          >
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`kind.${k}`)}
              </option>
            ))}
          </select>
        </label>
        {canEdit && (
          <div className="mt-auto flex items-center gap-1.5 pt-1">
            <Button
              size="icon-sm"
              variant="outline"
              disabled={busy || i === 0}
              onClick={() => move(i - 1)}
              aria-label={t('moveUp')}
            >
              <ArrowUp aria-hidden />
            </Button>
            <Button
              size="icon-sm"
              variant="outline"
              disabled={busy || i === all.length - 1}
              onClick={() => move(i + 1)}
              aria-label={t('moveDown')}
            >
              <ArrowDown aria-hidden />
            </Button>
            <span className="flex-1" />
            {confirming ? (
              <>
                <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                  {t('cancel')}
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={busy}
                  onClick={() => run(() => api(`${base}/${m.id}`, { method: 'DELETE' }))}
                >
                  {t('confirmRemove')}
                </Button>
              </>
            ) : (
              <Button size="sm" variant="ghost" onClick={() => setConfirming(true)}>
                <Trash2 aria-hidden />
                {t('remove')}
              </Button>
            )}
          </div>
        )}
        <FormError code={error} />
      </div>
    </li>
  );
}

function DemoVideo({
  projectId,
  initial,
  canEdit,
}: {
  projectId: string;
  initial: string | null;
  canEdit: boolean;
}) {
  const t = useTranslations('Showcase');
  const { run, busy, error } = useAction();
  const [url, setUrl] = useState(initial ?? '');
  const [saved, setSaved] = useState(false);
  const save = (value: string | null) =>
    run(async () => {
      await api(`/api/v1/projects/${projectId}/demo-video`, { method: 'PUT', body: { url: value } });
      setSaved(true);
      if (value === null) setUrl('');
    });
  return (
    <section
      aria-labelledby="video-h"
      className="max-w-2xl space-y-3 rounded-2xl border border-border bg-card p-5"
    >
      <h3 id="video-h" className="text-lg font-medium">
        {t('videoTitle')}
      </h3>
      <p className="text-sm text-muted-foreground">{t('videoHelp')}</p>
      <div className="flex flex-wrap gap-2">
        <input
          type="url"
          inputMode="url"
          aria-label={t('videoTitle')}
          placeholder="https://www.youtube.com/watch?v=…"
          value={url}
          disabled={!canEdit}
          onChange={(e) => {
            setUrl(e.target.value);
            setSaved(false);
          }}
          className="field min-w-0 flex-1"
        />
        {canEdit && (
          <>
            <Button disabled={busy} onClick={() => save(url.trim() || null)}>
              {t('videoSave')}
            </Button>
            {initial && (
              <Button variant="outline" disabled={busy} onClick={() => save(null)}>
                {t('videoClear')}
              </Button>
            )}
          </>
        )}
      </div>
      {saved && !error && (
        <p role="status" className="text-sm text-primary">
          {t('videoSaved')}
        </p>
      )}
      <FormError code={error} />
    </section>
  );
}
