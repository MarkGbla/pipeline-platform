'use client';

import 'lenis/dist/lenis.css';
import { useEffect } from 'react';

/**
 * Landing page only: Lenis smooth scrolling, plus gentle "proximity" snapping to the top of each `[data-snap]` section
 * when the scroll comes to rest near one. Tall sections still stop anywhere. Lenis keeps scroll 1:1 for reduced
 * motion; snapping is off then, and on touch or narrow screens where most sections are taller than the viewport.
 * Removed when leaving the page, so the rest of the site scrolls natively.
 */
export function SmoothScroll() {
  useEffect(() => {
    let destroyed = false;
    let cleanup = () => {};
    void (async () => {
      const [{ default: Lenis }, { default: Snap }] = await Promise.all([
        import('lenis'),
        import('lenis/snap'),
      ]);
      if (destroyed) return;
      const lenis = new Lenis({ autoRaf: true, anchors: { offset: -64 }, stopInertiaOnNavigate: true });
      const roomy = window.matchMedia('(min-width: 1024px) and (pointer: fine)').matches;
      const snap =
        roomy && !lenis.prefersReducedMotion
          ? new Snap(lenis, { type: 'proximity', distanceThreshold: '25%', duration: 0.9, debounce: 400 })
          : null;
      snap?.add(0); // the page top, not the hero's top (which sits under the sticky header)
      snap?.addElements([...document.querySelectorAll<HTMLElement>('[data-snap]')], { align: 'start' });
      cleanup = () => {
        snap?.destroy();
        lenis.destroy();
      };
    })();
    return () => {
      destroyed = true;
      cleanup();
    };
  }, []);
  return null;
}
