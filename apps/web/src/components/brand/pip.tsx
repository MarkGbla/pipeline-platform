export type PipMood = 'idle' | 'thinking' | 'happy' | 'concerned';

const INK = '#0a0a0a';
const LIME = '#bde25b';
const LIME_DARK = '#9fc642';
const LIME_LIGHT = '#e6f7b5';
const VIOLET = '#ad89fd';

/**
 * Pip, Pipeline's mascot: a pipe joint that carries projects through the pipeline. When it thinks, violet bubbles
 * rise from its open top. Decorative by default; pass `label` when Pip is the only thing saying something.
 */
export function Pip({
  mood = 'idle',
  className = 'size-8',
  label,
  animate = true,
  crop = 'full',
  box,
}: {
  mood?: PipMood;
  className?: string;
  label?: string;
  animate?: boolean;
  /** `face` crops to the collar and face, which stays readable down to 16px; the full elbow needs ~32px. */
  crop?: 'full' | 'face';
  /** Place Pip inside another SVG (user units) instead of sizing it with CSS. */
  box?: { x: number; y: number; size: number };
}) {
  return (
    <svg
      viewBox={crop === 'face' ? '5 0 38 38' : '0 0 64 64'}
      {...(box && { x: box.x, y: box.y, width: box.size, height: box.size })}
      className={`${className} ${crop === 'face' ? 'overflow-hidden' : 'overflow-visible'} ${animate && mood === 'thinking' ? 'motion-safe:animate-pip-bob' : ''}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {/* Body: one elbow, open at the top, flanged at both ends. */}
      <path d="M24 21 V38 Q24 52 38 52 H50" fill="none" stroke={LIME} strokeWidth="18" />
      <path d="M15.5 38 Q15.5 60.5 38 60.5 H50" fill="none" stroke={LIME_DARK} strokeWidth="2.5" />
      <rect x="41" y="43" width="2" height="18" fill={LIME_DARK} opacity="0.55" />
      <path d="M18.5 24 V37" stroke={LIME_LIGHT} strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
      <rect x="49" y="40" width="7" height="24" rx="2.5" fill={LIME_DARK} />
      <rect x="11" y="15" width="26" height="7.5" rx="3" fill={LIME_DARK} />
      <ellipse cx="24" cy="15.8" rx="11" ry="3" fill={INK} />
      <ellipse cx="24" cy="16.2" rx="6.5" ry="1.5" fill={VIOLET} opacity={mood === 'thinking' ? 0.7 : 0.3} />

      {/* Cheeks */}
      <ellipse cx="16.5" cy="34" rx="2" ry="1.25" fill={VIOLET} opacity="0.85" />
      <ellipse cx="31.5" cy="34" rx="2" ry="1.25" fill={VIOLET} opacity="0.85" />

      {/* Eyes (and brows): the PipWatcher nudges this group toward the pointer. */}
      <g data-pip-eyes style={{ transition: 'transform 180ms ease-out' }}>
        {mood === 'happy' ? (
          <g fill="none" stroke={INK} strokeWidth="1.9" strokeLinecap="round">
            <path d="M17.4 30 Q19.6 26.8 21.8 30" />
            <path d="M26.2 30 Q28.4 26.8 30.6 30" />
          </g>
        ) : (
          // Two groups: the CSS blink would otherwise replace the "looking up" offset.
          <g transform={mood === 'thinking' ? 'translate(1 -1.2)' : undefined}>
            <g
              className={animate ? 'motion-safe:animate-pip-blink' : undefined}
              style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            >
              <circle cx="19.6" cy="29" r="2.3" fill={INK} />
              <circle cx="28.4" cy="29" r="2.3" fill={INK} />
              <circle cx="20.4" cy="28.2" r="0.75" fill="#fff" />
              <circle cx="29.2" cy="28.2" r="0.75" fill="#fff" />
            </g>
          </g>
        )}
        {mood === 'concerned' && (
          <g stroke={INK} strokeWidth="1.5" strokeLinecap="round">
            <path d="M17 26.2 L21.6 24.9" />
            <path d="M31 26.2 L26.4 24.9" />
          </g>
        )}
      </g>

      {/* Mouth */}
      {mood === 'idle' && (
        <path
          d="M21.2 34.6 Q24 37.4 26.8 34.6"
          fill="none"
          stroke={INK}
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      )}
      {mood === 'happy' && <path d="M20.6 34 Q24 39.6 27.4 34 Z" fill={INK} />}
      {mood === 'thinking' && (
        <path d="M23 35.6 H26.4" stroke={INK} strokeWidth="1.7" strokeLinecap="round" />
      )}
      {mood === 'concerned' && (
        <path
          d="M20.6 36 Q22.3 34.4 24 36 Q25.7 37.6 27.4 36"
          fill="none"
          stroke={INK}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      )}

      {/* Thinking: bubbles rise out of the pipe, one after another. */}
      {mood === 'thinking' &&
        [
          { cx: 24, cy: 9.5, r: 2.2, d: 0 },
          { cx: 28.5, cy: 4.5, r: 1.6, d: 0.45 },
          { cx: 21, cy: 0.5, r: 1.2, d: 0.9 },
        ].map((b) => (
          <circle
            key={b.d}
            cx={b.cx}
            cy={b.cy}
            r={b.r}
            fill={VIOLET}
            className={animate ? 'motion-safe:animate-pip-bubble' : undefined}
            style={{ animationDelay: `${b.d}s`, transformBox: 'fill-box', transformOrigin: 'center' }}
          />
        ))}
    </svg>
  );
}
