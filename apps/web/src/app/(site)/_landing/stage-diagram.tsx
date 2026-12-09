import type { ReactNode } from 'react';
import styles from './pipeline-stages.module.css';

export type StageId = 'register' | 'review' | 'assess' | 'improve' | 'apply';

const diagrams: Record<StageId, ReactNode> = {
  register: (
    <>
      <path className={styles.wire} d="M155 94h49q12 0 12-12V71q0-12 12-12h23M155 114h49q12 0 12 12v8q0 12 12 12h23" />
      <path className={styles.pulse} pathLength="100" d="M155 94h49q12 0 12-12V71q0-12 12-12h23" />
      <path className={styles.pulseDelayed} pathLength="100" d="M155 114h49q12 0 12 12v8q0 12 12 12h23" />
      <rect className={styles.panel} x="30" y="44" width="128" height="116" rx="13" />
      <path className={styles.wire} d="M30 70h128" />
      <circle className={styles.dot} cx="46" cy="57" r="2.5" />
      <circle className={styles.dot} cx="56" cy="57" r="2.5" />
      <path className={styles.accent} d="m73 94-12 9 12 9m41-18 12 9-12 9m-15-23-9 28" />
      <path className={styles.detail} d="M62 138h65" />
      <rect className={styles.panel} x="250" y="30" width="118" height="144" rx="14" />
      <rect className={styles.tint} x="266" y="46" width="28" height="26" rx="6" />
      <path className={styles.accent} d="M280 53v12m-6-6h12" />
      <path className={styles.detail} d="M306 56h44m-44 9h30m-70 21h84" />
      <rect className={styles.inset} x="266" y="99" width="84" height="17" rx="4" />
      <rect className={styles.tint} x="266" y="128" width="55" height="23" rx="6" />
      <path className={styles.accent} d="m285 139 5 5 9-10" />
    </>
  ),
  review: (
    <>
      <path className={styles.wire} d="M181 68h31q16 0 16 16v10h20M181 132h31q16 0 16-16v-10h20" />
      <path className={styles.pulse} pathLength="100" d="M181 68h31q16 0 16 16v10h20" />
      <rect className={styles.inset} x="73" y="43" width="105" height="126" rx="11" />
      <rect className={styles.panel} x="59" y="30" width="119" height="128" rx="12" />
      <rect className={styles.tint} x="74" y="47" width="32" height="28" rx="6" />
      <circle className={styles.accent} cx="90" cy="56" r="3.5" />
      <path className={styles.accent} d="M83 68a7 7 0 0 1 14 0" />
      <path className={styles.detail} d="M117 55h42m-42 11h31m-74 28h85m-85 14h73m-73 14h56" />
      <rect className={styles.panel} x="248" y="42" width="92" height="114" rx="12" />
      <circle className={styles.tint} cx="294" cy="91" r="26" />
      <circle className={styles.accent} cx="290" cy="87" r="10" />
      <path className={styles.accent} d="m297 94 8 8" />
      <path className={styles.detail} d="M275 132h38" />
    </>
  ),
  assess: (
    <>
      <rect className={styles.panel} x="52" y="31" width="296" height="139" rx="15" />
      <path className={styles.wire} d="M52 59h296m-155 17v77" />
      <circle className={styles.dot} cx="69" cy="45" r="2.5" />
      <circle className={styles.dot} cx="79" cy="45" r="2.5" />
      <path className={styles.detail} d="M279 45h51" />
      {[0, 1, 2].map((row) =>
        [0, 1, 2].map((column) => (
          <g key={`${row}-${column}`} transform={`translate(${77 + column * 34} ${76 + row * 25})`}>
            <rect className={row === 2 && column > 0 ? styles.inset : styles.tint} width="27" height="19" rx="4" />
            {row === 2 && column > 0 ? (
              <path className={styles.detail} d="M10 9.5h7" />
            ) : (
              <path className={styles.accent} d="m9 10 3 3 6-7" />
            )}
          </g>
        )),
      )}
      <circle className={styles.wire} cx="269" cy="103" r="25" />
      <path className={styles.accent} d="M269 78a25 25 0 1 1-25 25" />
      <path className={styles.pulse} pathLength="100" d="M269 78a25 25 0 1 1-25 25" />
      <path className={styles.accent} d="m261 103 5 5 10-11" />
      <path className={styles.detail} d="M231 146h76" />
    </>
  ),
  improve: (
    <>
      <path className={styles.wire} d="M122 98h52q13 0 13-13V61q0-13 13-13h27m-40 37v2q0 13 13 13h27m-40-13v53q0 13 13 13h27" />
      <path className={styles.pulse} pathLength="100" d="M122 98h52q13 0 13-13V61q0-13 13-13h27" />
      <path className={styles.pulseDelayed} pathLength="100" d="M122 98h52q13 0 13-13v55q0 13 13 13h27" />
      <rect className={styles.panel} x="49" y="62" width="75" height="72" rx="14" />
      <path className={styles.accent} d="M86 82v19m0 13v.1" />
      <circle className={styles.dot} cx="187" cy="85" r="3" />
      {[29, 81, 134].map((y, i) => (
        <g key={y} transform={`translate(227 ${y})`}>
          <rect className={styles.panel} width="123" height="38" rx="9" />
          <rect className={styles.tint} x="10" y="9" width="20" height="20" rx="5" />
          {i === 0 ? (
            <path className={styles.accent} d="m15 19 4 4 7-8" />
          ) : (
            <path className={styles.detail} d="M16 19h8" />
          )}
          <path className={styles.detail} d={i === 1 ? 'M41 15h64m-64 9h44' : 'M41 15h54m-54 9h38'} />
        </g>
      ))}
    </>
  ),
  apply: (
    <>
      <rect className={styles.inset} x="65" y="47" width="137" height="121" rx="12" />
      <rect className={styles.panel} x="79" y="33" width="137" height="121" rx="12" />
      <rect className={styles.tint} x="96" y="51" width="34" height="32" rx="7" />
      <path className={styles.accent} d="M107 60h13m-13 7h13m-13 7h8" />
      <path className={styles.detail} d="M142 60h54m-54 11h36m-82 33h100m-100 12h83m-83 12h69" />
      <path className={styles.wire} d="M217 95h62" />
      <path className={styles.pulse} pathLength="100" d="M217 95h62" />
      <circle className={styles.tint} cx="306" cy="95" r="34" />
      <circle className={styles.accent} cx="306" cy="95" r="25" />
      <path className={styles.accent} d="M296 95h19m-7-7 7 7-7 7" />
    </>
  ),
};

export function StageDiagram({ stage }: { stage: StageId }) {
  return (
    <svg viewBox="0 0 400 200" aria-hidden="true" focusable="false">
      {diagrams[stage]}
    </svg>
  );
}
