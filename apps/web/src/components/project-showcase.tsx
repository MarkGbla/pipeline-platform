'use client';

import { ChevronLeft, ChevronRight, Play, Trash2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { FormError } from '@/components/form-error';
import { Reveal } from '@/components/motion';
import { api, ApiError } from '@/lib/api';

type Media = {
  id: string;
  kind: 'DESKTOP' | 'MOBILE' | 'PHOTO';
  caption: string;
  alt: string;
  width: number;
  height: number;
};
type Labels = {
  title: string;
  watch: string;
  phones: string;
  open: string;
  close: string;
  prev: string;
  next: string;
  remove: string;
};
const src = (id: string) => `/api/v1/public/media/${id}`;

/**
 * A project's own screens and photos. Desktop screens and photos in a grid (the first one large), phone screens in
 * device frames, one full-size viewer for all of them. Moderators get a remove action in the viewer.
 */
export function ProjectShowcase({
  projectId,
  media,
  demoVideoUrl,
  canModerate,
  labels,
}: {
  projectId: string;
  media: Media[];
  demoVideoUrl: string | null;
  canModerate: boolean;
  labels: Labels;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const touchX = useRef(0);
  const [i, setI] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const wide = media.filter((m) => m.kind !== 'MOBILE');
  const phones = media.filter((m) => m.kind === 'MOBILE');
  const order = [...wide, ...phones]; // viewer order follows the layout
  const open = (m: Media) => {
    setI(order.indexOf(m));
    dialog.current?.showModal();
  };
  const go = (n: number) => setI((n + order.length) % order.length);
  const cur = order[i];
  const alt = (m: Media) => m.alt;

  const thumb = (
    m: Media,
    className: string,
    sizes: { w: number; h: number },
    style?: React.CSSProperties,
  ) => (
    <button
      type="button"
      onClick={() => open(m)}
      aria-label={`${labels.open}: ${alt(m)}`}
      className={`group block w-full cursor-zoom-in overflow-hidden ${className}`}
      style={style}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- served (re-encoded, sized) by our own route */}
      <img
        src={src(m.id)}
        alt=""
        width={sizes.w}
        height={sizes.h}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover object-top transition-transform duration-700 ease-(--ease-out-expo) group-hover:scale-[1.02]"
      />
    </button>
  );

  return (
    <section aria-labelledby="showcase-h" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="showcase-h" className="text-lg font-medium">
          {labels.title}
        </h2>
        {demoVideoUrl && (
          <a
            href={demoVideoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-2 rounded-full border border-[#3a3a3a] pr-4 pl-1.5 text-sm hover:border-[#555] hover:bg-accent"
          >
            <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Play aria-hidden className="size-3 fill-current" />
            </span>
            {labels.watch}
          </a>
        )}
      </div>

      {wide.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {wide.map((m, n) => (
            <Reveal
              as="li"
              key={m.id}
              delay={Math.min(n, 3) * 0.05}
              className={n === 0 ? 'sm:col-span-2' : ''}
            >
              <figure>
                {m.kind === 'DESKTOP' ? (
                  <div className="overflow-hidden rounded-xl border border-border bg-card">
                    <div aria-hidden className="flex h-6 items-center gap-1 border-b border-border px-3">
                      <span className="size-1.5 rounded-full bg-[#3a3a3a]" />
                      <span className="size-1.5 rounded-full bg-[#3a3a3a]" />
                      <span className="size-1.5 rounded-full bg-[#3a3a3a]" />
                    </div>
                    {thumb(m, 'aspect-[16/10]', { w: m.width, h: m.height })}
                  </div>
                ) : (
                  thumb(m, 'aspect-[4/3] rounded-xl border border-border', { w: m.width, h: m.height })
                )}
                {m.caption && (
                  <figcaption className="mt-2 text-sm text-muted-foreground">{m.caption}</figcaption>
                )}
              </figure>
            </Reveal>
          ))}
        </ul>
      )}

      {phones.length > 0 && (
        <div>
          {wide.length > 0 && <h3 className="mb-3 text-sm text-muted-foreground">{labels.phones}</h3>}
          <ul className="-mx-1 flex snap-x gap-4 overflow-x-auto px-1 pb-2">
            {phones.map((m, n) => (
              <Reveal
                as="li"
                key={m.id}
                delay={Math.min(n, 4) * 0.05}
                className="w-40 shrink-0 snap-start sm:w-48"
              >
                <figure>
                  <div className="rounded-[1.75rem] border border-[#333] bg-[#111] p-1.5 shadow-[inset_0_0_0_1px_#000]">
                    {/* Follow the screen's own shape (keypad phones are 3:4), from 4:3 up to a tall smartphone;
                        only longer captures are cropped, from the top. */}
                    {thumb(
                      m,
                      'rounded-[1.35rem] bg-black',
                      { w: m.width, h: m.height },
                      { aspectRatio: `1 / ${Math.min(Math.max(m.height / m.width, 0.75), 19.5 / 9)}` },
                    )}
                  </div>
                  {m.caption && (
                    <figcaption className="mt-2 text-center text-xs text-muted-foreground">
                      {m.caption}
                    </figcaption>
                  )}
                </figure>
              </Reveal>
            ))}
          </ul>
        </div>
      )}

      <dialog
        ref={dialog}
        aria-label={cur ? alt(cur) : labels.title}
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') go(i + 1);
          if (e.key === 'ArrowLeft') go(i - 1);
        }}
        onTouchStart={(e) => (touchX.current = e.touches[0]!.clientX)}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0]!.clientX - touchX.current;
          if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1));
        }}
        className="m-auto max-h-none max-w-none bg-transparent p-0 text-foreground backdrop:bg-black/90"
      >
        {cur && (
          <div className="flex w-[min(96vw,1400px)] flex-col items-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- full-size view */}
            <img
              src={src(cur.id)}
              alt={alt(cur)}
              width={cur.width}
              height={cur.height}
              className={`max-h-[82vh] w-auto rounded-xl object-contain ${cur.kind === 'MOBILE' ? 'rounded-[1.5rem]' : ''}`}
            />
            <div className="mt-3 flex w-full items-center justify-between gap-4 text-sm">
              <p className="min-w-0 truncate">{cur.caption}</p>
              <div className="flex shrink-0 gap-2">
                {canModerate && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await api(`/api/v1/projects/${projectId}/media/${cur.id}`, { method: 'DELETE' });
                        dialog.current?.close();
                        router.refresh();
                      } catch (e) {
                        setError(e instanceof ApiError ? e.code : 'request.failed');
                      }
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-destructive/40 px-3 text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 aria-hidden className="size-4" />
                    {labels.remove}
                  </button>
                )}
                {order.length > 1 && (
                  <>
                    <IconButton label={labels.prev} onClick={() => go(i - 1)}>
                      <ChevronLeft aria-hidden className="size-4" />
                    </IconButton>
                    <IconButton label={labels.next} onClick={() => go(i + 1)}>
                      <ChevronRight aria-hidden className="size-4" />
                    </IconButton>
                  </>
                )}
                <IconButton label={labels.close} onClick={() => dialog.current?.close()}>
                  <X aria-hidden className="size-4" />
                </IconButton>
              </div>
            </div>
            <FormError code={error} />
          </div>
        )}
      </dialog>
    </section>
  );
}

const IconButton = ({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    className="inline-flex size-9 items-center justify-center rounded-full border border-[#3a3a3a] hover:bg-accent"
  >
    {children}
  </button>
);
