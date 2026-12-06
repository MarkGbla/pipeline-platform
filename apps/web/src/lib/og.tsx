import 'server-only';
import type { ReactNode } from 'react';
import type { PipMood } from '@/components/brand/pip';

export const OG_SIZE = { width: 1200, height: 630 };
export const LIME = '#bde25b';
const MUTED = '#a3a3a3';

// Pip's two preview poses, pre-rendered from components/brand/pip.tsx (next/og pages can't use react-dom/server).
// Re-generate if Pip's drawing changes.
const PIP_SVG: Record<'happy' | 'idle', string> = {
  happy:
    '<svg viewBox="0 0 64 64"><path d="M24 21 V38 Q24 52 38 52 H50" fill="none" stroke="#bde25b" stroke-width="18"></path><path d="M15.5 38 Q15.5 60.5 38 60.5 H50" fill="none" stroke="#9fc642" stroke-width="2.5"></path><rect x="41" y="43" width="2" height="18" fill="#9fc642" opacity="0.55"></rect><path d="M18.5 24 V37" stroke="#e6f7b5" stroke-width="2.2" stroke-linecap="round" opacity="0.85"></path><rect x="49" y="40" width="7" height="24" rx="2.5" fill="#9fc642"></rect><rect x="11" y="15" width="26" height="7.5" rx="3" fill="#9fc642"></rect><ellipse cx="24" cy="15.8" rx="11" ry="3" fill="#0a0a0a"></ellipse><ellipse cx="24" cy="16.2" rx="6.5" ry="1.5" fill="#ad89fd" opacity="0.3"></ellipse><ellipse cx="16.5" cy="34" rx="2" ry="1.25" fill="#ad89fd" opacity="0.85"></ellipse><ellipse cx="31.5" cy="34" rx="2" ry="1.25" fill="#ad89fd" opacity="0.85"></ellipse><g data-pip-eyes="true"><g fill="none" stroke="#0a0a0a" stroke-width="1.9" stroke-linecap="round"><path d="M17.4 30 Q19.6 26.8 21.8 30"></path><path d="M26.2 30 Q28.4 26.8 30.6 30"></path></g></g><path d="M20.6 34 Q24 39.6 27.4 34 Z" fill="#0a0a0a"></path></svg>',
  idle: '<svg viewBox="0 0 64 64"><path d="M24 21 V38 Q24 52 38 52 H50" fill="none" stroke="#bde25b" stroke-width="18"></path><path d="M15.5 38 Q15.5 60.5 38 60.5 H50" fill="none" stroke="#9fc642" stroke-width="2.5"></path><rect x="41" y="43" width="2" height="18" fill="#9fc642" opacity="0.55"></rect><path d="M18.5 24 V37" stroke="#e6f7b5" stroke-width="2.2" stroke-linecap="round" opacity="0.85"></path><rect x="49" y="40" width="7" height="24" rx="2.5" fill="#9fc642"></rect><rect x="11" y="15" width="26" height="7.5" rx="3" fill="#9fc642"></rect><ellipse cx="24" cy="15.8" rx="11" ry="3" fill="#0a0a0a"></ellipse><ellipse cx="24" cy="16.2" rx="6.5" ry="1.5" fill="#ad89fd" opacity="0.3"></ellipse><ellipse cx="16.5" cy="34" rx="2" ry="1.25" fill="#ad89fd" opacity="0.85"></ellipse><ellipse cx="31.5" cy="34" rx="2" ry="1.25" fill="#ad89fd" opacity="0.85"></ellipse><g data-pip-eyes="true"><g><g><circle cx="19.6" cy="29" r="2.3" fill="#0a0a0a"></circle><circle cx="28.4" cy="29" r="2.3" fill="#0a0a0a"></circle><circle cx="20.4" cy="28.2" r="0.75" fill="#fff"></circle><circle cx="29.2" cy="28.2" r="0.75" fill="#fff"></circle></g></g></g><path d="M21.2 34.6 Q24 37.4 26.8 34.6" fill="none" stroke="#0a0a0a" stroke-width="1.7" stroke-linecap="round"></path></svg>',
};

/** Pip as an image: the preview renderer draws <img> reliably, nested SVG components less so. */
export function pipImage(mood: PipMood, size: number, face = false) {
  const svg = (PIP_SVG[mood as 'happy' | 'idle'] ?? PIP_SVG.idle).replace(
    '<svg viewBox="0 0 64 64"',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${face ? '5 0 38 38' : '0 0 64 64'}"`,
  );
  return (
    // eslint-disable-next-line @next/next/no-img-element -- rendered to PNG by next/og, not a page
    <img
      src={`data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`}
      width={size}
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
