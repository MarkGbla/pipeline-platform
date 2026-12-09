import { Pip, type PipMood } from './pip';

const T = 24; // tile size in SVG units
const N = 1,
  E = 2,
  S = 4,
  W = 8;

/** Small seeded PRNG: the same seed draws the same network on the server and in every browser. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One tile's pipe, from which of its four sides are open. Elbows bend round the corner instead of meeting at a point. */
function tilePath(mask: number, x: number, y: number) {
  const cx = x + T / 2,
    cy = y + T / 2,
    h = T / 2;
  const elbow: Record<number, string> = {
    [N | E]: `M${cx} ${y} A${h} ${h} 0 0 0 ${x + T} ${cy}`,
    [E | S]: `M${x + T} ${cy} A${h} ${h} 0 0 0 ${cx} ${y + T}`,
    [S | W]: `M${cx} ${y + T} A${h} ${h} 0 0 0 ${x} ${cy}`,
    [W | N]: `M${x} ${cy} A${h} ${h} 0 0 0 ${cx} ${y}`,
  };
  if (elbow[mask]) return elbow[mask]!;
  const seg: string[] = [];
  if (mask & N) seg.push(`M${cx} ${cy} V${y}`);
  if (mask & E) seg.push(`M${cx} ${cy} H${x + T}`);
  if (mask & S) seg.push(`M${cx} ${cy} V${y + T}`);
  if (mask & W) seg.push(`M${cx} ${cy} H${x}`);
  return seg.join(' ');
}
const bits = (m: number) => [N, E, S, W].filter((b) => m & b).length;

/**
 * A mosaic of pipe tiles with Pip plugged into the network: Pipeline's picture for empty and in-between places.
 * Pipes joined to Pip carry a slow lime flow; the rest stay quiet greys and fade out toward the edges.
 * Decorative: always hidden from assistive technology.
 */
export function PipeMosaic({
  cols = 10,
  rows = 6,
  seed = 7,
  mood = 'idle',
  pip = true,
  density = 0.55,
  className = '',
}: {
  cols?: number;
  rows?: number;
  seed?: number;
  mood?: PipMood;
  /** Leave Pip out for a plain pattern. */
  pip?: boolean;
  /** Share of tile edges that carry a pipe. */
  density?: number;
  className?: string;
}) {
  const r = rng(seed);
  // Pip takes a 2x2 block a little left of centre; its open top and right flange join the network.
  const px = Math.max(0, Math.floor(cols / 2) - 1),
    py = Math.max(0, Math.floor(rows / 2) - 1);
  const inPip = (x: number, y: number) => pip && x >= px && x <= px + 1 && y >= py && y <= py + 1;

  // Decide each shared edge once, so neighbouring tiles always agree.
  const h = Array.from({ length: rows }, () => Array.from({ length: cols - 1 }, () => r() < density));
  const v = Array.from({ length: rows - 1 }, () => Array.from({ length: cols }, () => r() < density));
  const mask = (x: number, y: number) => {
    if (inPip(x, y)) return 0;
    let m = 0;
    if (y > 0 && v[y - 1]![x]) m |= N;
    if (x < cols - 1 && h[y]![x]) m |= E;
    if (y < rows - 1 && v[y]![x]) m |= S;
    if (x > 0 && h[y]![x - 1]) m |= W;
    return m;
  };
  if (pip) {
    // Clear every edge into Pip's block, then open its two joints: the top opening and the right flange.
    for (let y = py; y <= py + 1 && y < rows; y++) {
      if (px > 0) h[y]![px - 1] = false;
      if (px + 1 < cols - 1) h[y]![px + 1] = false;
    }
    for (const x of [px, px + 1].filter((x) => x < cols)) {
      if (py > 0) v[py - 1]![x] = false;
      if (py + 1 < rows - 1) v[py + 1]![x] = false;
    }
    if (py > 0) v[py - 1]![px] = true;
    if (px + 2 < cols && py + 1 < rows) h[py + 1]![px + 1] = true;
  }

  // Follow the network out from Pip's two connections: those tiles carry the flow.
  const live = new Set<string>();
  if (pip) {
    const queue: [number, number][] = [];
    if (py > 0) queue.push([px, py - 1]);
    if (px + 2 < cols) queue.push([px + 2, py + 1]);
    while (queue.length && live.size < 14) {
      const [x, y] = queue.shift()!;
      const k = `${x},${y}`;
      if (live.has(k) || inPip(x, y)) continue;
      live.add(k);
      const m = mask(x, y);
      if (m & N) queue.push([x, y - 1]);
      if (m & E) queue.push([x + 1, y]);
      if (m & S) queue.push([x, y + 1]);
      if (m & W) queue.push([x - 1, y]);
    }
  }

  const id = `pm-${seed}-${cols}x${rows}`;
  // Few elements, many segments: each style is one path, which keeps the markup small on slow connections.
  const d = { base: [] as string[], live: [] as string[] };
  const caps = { base: [] as string[], live: [] as string[] };
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const m = mask(x, y);
      if (!m) continue;
      const k = live.has(`${x},${y}`) ? 'live' : 'base';
      d[k].push(tilePath(m, x * T, y * T));
      if (bits(m) === 1)
        caps[k].push(`M${x * T + T / 2 - 4.5} ${y * T + T / 2}a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0`);
    }
  const W_ = cols * T,
    H_ = rows * T;
  const grid =
    Array.from({ length: cols + 1 }, (_, i) => `M${i * T} 0V${H_}`).join('') +
    Array.from({ length: rows + 1 }, (_, i) => `M0 ${i * T}H${W_}`).join('');
  const base = d.base.join(''),
    lit = d.live.join('');

  return (
    <svg viewBox={`0 0 ${W_} ${H_}`} aria-hidden className={`overflow-visible ${className}`}>
      <defs>
        <radialGradient id={`${id}-g`} cx="50%" cy="50%" r="50%">
          <stop offset="40%" stopColor="#fff" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <mask id={`${id}-m`}>
          <rect width={W_} height={H_} fill={`url(#${id}-g)`} />
        </mask>
      </defs>
      <g mask={`url(#${id}-m)`} fill="none">
        {/* Faint tile grid, the mosaic's grout. */}
        <path d={grid} stroke="#1a1a1a" strokeWidth="0.75" />
        <path d={base} stroke="#262626" strokeWidth="7" />
        <path d={base} stroke="#303030" strokeWidth="1.5" transform="translate(-1.2 -1.2)" />
        <path d={caps.base.join('')} fill="#2e2e2e" />
        {lit && (
          <>
            <path d={lit} stroke="#3d4a1c" strokeWidth="7" />
            <path d={lit} stroke="#5c7027" strokeWidth="1.5" transform="translate(-1.2 -1.2)" />
            <path d={caps.live.join('')} fill="#5c7027" />
            <path
              d={lit}
              stroke="#bde25b"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="2 10"
              className="motion-safe:animate-pipe-flow"
            />
          </>
        )}
      </g>
      {/* Sized so Pip's open top sits on column px and its flange meets the pipe at column px + 2. */}
      {pip && <Pip mood={mood} crop="mark" box={{ x: px * T - 15, y: py * T - 15, size: 72 }} />}
    </svg>
  );
}
