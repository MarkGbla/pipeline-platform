'use client';

import { useAnimate } from 'motion/react-mini';
import { useEffect, type ReactNode } from 'react';
import { EASE } from '@/components/motion';

// The first page paints as-is; every later navigation eases in (template.tsx remounts on each route change).
let firstPaint = true;

export default function Template({ children }: { children: ReactNode }) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  useEffect(() => {
    if (firstPaint) {
      firstPaint = false;
      return;
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = scope.current;
    animate(
      el,
      {
        opacity: [0, 1],
        transform: ['translateY(10px)', 'translateY(0px)'],
        filter: ['blur(4px)', 'blur(0px)'],
      },
      { duration: 0.45, ease: EASE },
    ).then(() => {
      // A leftover transform or filter would trap position:fixed descendants.
      el.style.transform = el.style.filter = '';
    });
  }, [animate, scope]);
  return <div ref={scope}>{children}</div>;
}
