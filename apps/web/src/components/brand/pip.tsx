import { useId, type CSSProperties } from 'react';
import styles from './pip.module.css';

export type PipMood =
  | 'idle'
  | 'happy'
  | 'focused'
  | 'building'
  | 'idea'
  | 'progress'
  | 'success'
  | 'code'
  | 'thinking'
  | 'concerned';

const PIP_POSE: Record<PipMood, string> = {
  idle: 'default',
  happy: 'happy',
  focused: 'focused',
  building: 'building',
  idea: 'idea',
  progress: 'progress',
  success: 'success',
  code: 'code',
  thinking: 'idea',
  concerned: 'focused',
};

const BRAND_POSES = ['happy', 'focused', 'building', 'code', 'idea', 'progress', 'success'] as const;

function poseUrl(mood: PipMood) {
  const pose = PIP_POSE[mood];
  const format = pose === 'default' || pose === 'happy' ? 'png' : 'webp';
  return `/pip/${pose}.${format}`;
}

const VIEW_BOX = {
  full: '0 24 432 456',
  face: '62 113 222 222',
  mark: '52 107 345 372',
};

export function Pip({
  mood = 'idle',
  className = 'size-8',
  label,
  animate = false,
  expressive = false,
  crop = 'full',
  box,
}: {
  mood?: PipMood;
  className?: string;
  label?: string;
  animate?: boolean;
  expressive?: boolean;
  crop?: keyof typeof VIEW_BOX;
  /** Position inside the pipe mosaic in its SVG user units. */
  box?: { x: number; y: number; size: number };
}) {
  const id = useId();
  const showBrandPoses = expressive && mood === 'idle';
  return (
    <svg
      viewBox={VIEW_BOX[crop]}
      {...(box && { x: box.x, y: box.y, width: box.size, height: box.size })}
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      data-pip-mood={mood}
      style={showBrandPoses ? ({ '--pip-pose-count': BRAND_POSES.length } as CSSProperties) : undefined}
    >
      {showBrandPoses ? (
        <g className={styles.restingPose}>
          <defs>
            <radialGradient id={`${id}-feather`}>
              <stop offset="77%" stopColor="white" />
              <stop offset="100%" stopColor="white" stopOpacity="0" />
            </radialGradient>
            <mask id={`${id}-eyes`} maskUnits="userSpaceOnUse" x="0" y="0" width="432" height="480">
              {/* Align the smiling pose's closed lids with the open eyes, feathering the edges. */}
              <g fill={`url(#${id}-feather)`}>
                <ellipse cx="153" cy="252" rx="28" ry="31" className={styles.leftLid} />
                <ellipse cx="220" cy="255" rx="26" ry="29" className={styles.rightLid} />
              </g>
            </mask>
            <mask id={`${id}-mouth`} maskUnits="userSpaceOnUse" x="0" y="0" width="432" height="480">
              <ellipse cx="186" cy="287" rx="24" ry="16" fill={`url(#${id}-feather)`} />
            </mask>
          </defs>
          <image href={poseUrl('idle')} width="432" height="480" />
          <g mask={`url(#${id}-eyes)`}>
            <image href={poseUrl('happy')} width="432" height="480" x="4" y="3" />
          </g>
          <g mask={`url(#${id}-mouth)`} className={styles.smile}>
            <image href={poseUrl('focused')} width="432" height="480" />
          </g>
          <g className={styles.spark} fill="#f6fc8d">
            <path d="M293 214q1 11 12 13-11 2-12 13-2-11-13-13 11-2 13-13Z" />
            <circle cx="312" cy="243" r="3.5" />
          </g>
        </g>
      ) : (
        <image
          key={PIP_POSE[mood]}
          href={poseUrl(mood)}
          width="432"
          height="480"
          className={animate ? styles.reaction : undefined}
        />
      )}
      {showBrandPoses &&
        BRAND_POSES.map((pose, index) => (
          <image
            key={pose}
            href={poseUrl(pose)}
            width="432"
            height="480"
            data-pip-pose={pose}
            className={styles.alternatePose}
            style={{ '--pip-pose-index': index } as CSSProperties}
          />
        ))}
    </svg>
  );
}
