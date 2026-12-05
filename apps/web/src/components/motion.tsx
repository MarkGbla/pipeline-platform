'use client';

import { inView } from 'motion';
import { useAnimate } from 'motion/react-mini';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Exponential ease-out used across the product. */
export const EASE = [0.16, 1, 0.3, 1] as const;

const reduced = () => typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const belowFold = (el: Element) => el.getBoundingClientRect().top > innerHeight * 0.92;
/** Hydrated soon after first paint: replaying an above-the-fold animation now won't read as a flicker. */
const fresh = () => performance.now() < 1800;
/** Animate this element from its start state? Below the fold always; above it only right after load. */
export const shouldPlay = (el: Element) => !reduced() && (belowFold(el) || fresh());

/**
 * Rises into place the first time it scrolls into view. Content is visible by default: only elements that start
 * below the fold are hidden, after hydration, so a failed script or reduced motion never hides anything.
 */
export function Reveal({
  children,
  className,
  delay = 0,
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: 'div' | 'section' | 'li' | 'article';
}) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  useEffect(() => {
    const el = scope.current;
    if (!el || reduced() || !belowFold(el)) return;
    el.style.opacity = '0';
    el.style.transform = 'translateY(28px)';
    el.style.filter = 'blur(6px)';
    return inView(
      el,
      () => {
        animate(
          el,
          { opacity: 1, transform: 'translateY(0px)', filter: 'blur(0px)' },
          { duration: 0.8, delay, ease: EASE },
        );
      },
      { margin: '0px 0px -12% 0px' },
    );
  }, [animate, delay, scope]);
  return (
    <Tag ref={scope as never} className={className}>
      {children}
    </Tag>
  );
}

/** Runs `onEnter` once when the element first becomes visible (or at once with reduced motion). */
export function useOnceInView<T extends Element>(onEnter: () => void, margin = '0px 0px -10% 0px') {
  const ref = useRef<T>(null);
  const cb = useRef(onEnter);
  cb.current = onEnter;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return inView(el, () => void cb.current(), { margin: margin as never });
  }, [margin]);
  return ref;
}

/** A number that counts up from zero when it scrolls into view. Server-rendered with its final value. */
export function CountUp({
  value,
  suffix = '',
  duration = 1.1,
}: {
  value: number;
  suffix?: string;
  duration?: number;
}) {
  const [shown, setShown] = useState(value);
  const ref = useOnceInView<HTMLSpanElement>(() => {
    if (value === 0 || !ref.current || !shouldPlay(ref.current)) return;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / (duration * 1000));
      setShown(Math.round(value * (1 - Math.pow(2, -10 * t))));
      if (t < 1) requestAnimationFrame(tick);
      else setShown(value);
    };
    setShown(0);
    requestAnimationFrame(tick);
  });
  return (
    <span ref={ref} data-num>
      {shown}
      {suffix}
    </span>
  );
}

/**
 * A bar that fills to `value`%. The fill is a CSS animation, so it plays on first paint without JavaScript; bars
 * below the fold are rewound and replayed when they scroll into view.
 */
export function MeterFill({ value, className = 'bg-primary' }: { value: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced() || !belowFold(el)) return;
    const a = el.getAnimations()[0];
    if (!a) return;
    a.pause();
    a.currentTime = 0;
    return inView(el, () => void a.play(), { margin: '0px 0px -10% 0px' });
  }, []);
  return (
    <div
      ref={ref}
      className={`animate-meter h-full origin-left rounded-full ${className}`}
      style={{ transform: `scaleX(${value / 100})` }}
    />
  );
}
