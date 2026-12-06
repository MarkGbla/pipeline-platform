import { ImageResponse } from 'next/og';
import { getTranslations } from 'next-intl/server';
import { LIME, OG_SIZE, OgFrame, ogMuted } from '@/lib/og';
import { loadProject } from './_data';

export const runtime = 'nodejs';
export const size = OG_SIZE;
export const contentType = 'image/png';
export const alt = 'Project on Pipeline';

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** A project's link preview: its name, summary and how many of the nine DPG indicators it meets. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const p = await loadProject((await params).slug);
  const t = await getTranslations('Meta.og');
  const met = p.assessment?.metCount ?? 0;
  return new ImageResponse(
    <OgFrame mood={p.assessment ? 'happy' : 'idle'} pipSize={240}>
      <div style={{ display: 'flex', fontSize: 72, fontWeight: 600, lineHeight: 1.05, letterSpacing: -2 }}>
        {clip(p.name, 48)}
      </div>
      {p.summary && (
        <div style={{ display: 'flex', marginTop: 22, fontSize: 30, lineHeight: 1.35, color: ogMuted }}>
          {clip(p.summary, 130)}
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', marginTop: 44 }}>
        <div style={{ display: 'flex', fontSize: 28, color: p.assessment ? '#fafafa' : ogMuted }}>
          {p.assessment ? t('readiness', { met }) : t('notAssessed')}
        </div>
        <div style={{ display: 'flex', marginTop: 14 }}>
          {Array.from({ length: 9 }, (_, i) => (
            <div
              key={i}
              style={{
                width: 56,
                height: 12,
                marginRight: 8,
                borderRadius: 6,
                background: i < met ? LIME : '#262626',
              }}
            />
          ))}
        </div>
      </div>
    </OgFrame>,
    size,
  );
}
