'use client';

import { useEffect } from 'react';

const MAX_X = 2.2; // in Pip's own drawing units: enough to read as "looking", never off the face
const MAX_Y = 1.6;

/**
 * Makes every Pip on the page look toward the pointer. One listener for the whole site, throttled to a frame;
 * skipped for reduced motion and on touch screens, where there is no pointer to follow.
 */
export function PipWatcher() {
  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;
    let x = 0;
    let y = 0;
    let frame = 0;
    const look = () => {
      frame = 0;
      for (const eyes of document.querySelectorAll<SVGGElement>('[data-pip-eyes]')) {
        const r = eyes.getBoundingClientRect();
        if (!r.width || r.bottom < 0 || r.top > window.innerHeight) continue;
        const dx = x - (r.left + r.width / 2);
        const dy = y - (r.top + r.height / 2);
        const d = Math.hypot(dx, dy) || 1;
        const reach = Math.min(1, d / 160); // eases in, so the eyes don't jitter when the pointer is on Pip
        eyes.style.transform = `translate(${((dx / d) * MAX_X * reach).toFixed(2)}px, ${((dy / d) * MAX_Y * reach).toFixed(2)}px)`;
      }
    };
    const move = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      if (!frame) frame = requestAnimationFrame(look);
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
