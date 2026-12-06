import { ImageResponse } from 'next/og';
import { getTranslations } from 'next-intl/server';
import { LIME, OG_SIZE, OgFrame, ogMuted } from '@/lib/og';

export const runtime = 'nodejs';
export const size = OG_SIZE;
export const contentType = 'image/png';
export const alt = 'Pipeline: get your open-source project ready to be a digital public good';

/** The default link preview for every page that has no image of its own. */
export default async function Image() {
  const t = await getTranslations('Meta.og');
  const [before, after] = t('headline').split('digital public good');
  return new ImageResponse(
    <OgFrame>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          fontSize: 66,
          fontWeight: 600,
          lineHeight: 1.08,
          letterSpacing: -1.5,
        }}
      >
        {before}
        <span style={{ color: LIME }}>digital public good</span>
        {after}
      </div>
      <div style={{ display: 'flex', marginTop: 28, fontSize: 30, color: ogMuted }}>{t('sub')}</div>
    </OgFrame>,
    size,
  );
}
