import { ImageResponse } from 'next/og';
import { pipImage } from '@/lib/og';

export const runtime = 'nodejs';
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

/** Home-screen icon: Pip's face on the dark olive used behind avatars. */
export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#1f2612',
      }}
    >
      {pipImage('idle', 150, true)}
    </div>,
    size,
  );
}
