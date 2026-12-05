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
      // Snap points sit 32px below the sticky header, so a section's heading is never covered by it. Lenis Snap has
      // no offset option, so the points are computed here and again whenever the page reflows.
      let removers: (() => void)[] = [];
      const place = () => {
        if (!snap) return;
        removers.forEach((r) => r());
        const header = document.querySelector('header')?.getBoundingClientRect().height ?? 0;
        const tops = [...document.querySelectorAll<HTMLElement>('[data-snap]')].map(
          (el) => el.getBoundingClientRect().top + window.scrollY - header - 32,
        );
        removers = [0, ...tops].map((y) => snap.add(Math.max(0, Math.round(y))));
      };
      place();
      const reflow = new ResizeObserver(place);
      reflow.observe(document.body);
      cleanup = () => {
        reflow.disconnect();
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
