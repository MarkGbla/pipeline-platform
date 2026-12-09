import 'server-only';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ReactNode } from 'react';
import type { PipMood } from '@/components/brand/pip';

export const OG_SIZE = { width: 1200, height: 630 };
export const LIME = '#bde25b';
const MUTED = '#a3a3a3';

/** Static PNGs keep the artwork available to the server-side image renderer. */
export function pipImage(mood: PipMood, size: number, face = false) {
  const pose = face ? 'face' : mood === 'happy' ? 'happy' : 'default';
  const image = readFileSync(join(process.cwd(), 'public', 'pip', `${pose}.png`));
  return (
    // eslint-disable-next-line @next/next/no-img-element -- rendered to PNG by next/og, not a page
    <img
      src={`data:image/png;base64,${image.toString('base64')}`}
      width={face ? size : Math.round(size * 0.9)}
      height={size}
      alt=""
    />
  );
}

/** The shared frame of every link preview: black, the lime wordmark, a hairline, content, and Pip. */
export function OgFrame({
  children,
  mood = 'happy',
  pipSize = 300,
}: {
  children: ReactNode;
  mood?: PipMood;
  pipSize?: number;
}) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        background: '#000',
        color: '#fafafa',
        padding: '64px 72px',
        position: 'relative',
        backgroundImage:
          'linear-gradient(#141414 1px, transparent 1px), linear-gradient(90deg, #141414 1px, transparent 1px)',
        backgroundSize: '60px 60px',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', fontSize: 34, fontWeight: 700, letterSpacing: 6, color: LIME }}>
          PIPELINE
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            justifyContent: 'center',
            paddingRight: 40,
          }}
        >
          {children}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-end' }}>{pipImage(mood, pipSize)}</div>
    </div>
  );
}

export const ogMuted = MUTED;
